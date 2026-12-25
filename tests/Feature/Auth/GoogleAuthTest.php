<?php

use App\Models\User;
use Illuminate\Support\Facades\Http;
use Spatie\Permission\Models\Role;

/**
 * Google OIDC tests. A real RSA keypair stands in for Google:
 * ID tokens are signed RS256 and the JWKS + token endpoints are
 * faked, so signature, iss, aud, exp and email_verified
 * validation all run for real. No real Google calls, no real
 * credentials.
 */
function googleTestKeypair(): array
{
    static $keypair = null;

    if ($keypair === null) {
        $key = openssl_pkey_new([
            'private_key_bits' => 2048,
            'private_key_type' => OPENSSL_KEYTYPE_RSA,
        ]);
        openssl_pkey_export($key, $privateKey);
        $details = openssl_pkey_get_details($key);

        $encode = fn (string $value) => rtrim(strtr(base64_encode($value), '+/', '-_'), '=');

        $keypair = [
            'private' => $privateKey,
            'jwks' => ['keys' => [[
                'kty' => 'RSA',
                'kid' => 'google-test-key',
                'use' => 'sig',
                'alg' => 'RS256',
                'n' => $encode($details['rsa']['n']),
                'e' => $encode($details['rsa']['e']),
            ]]],
        ];
    }

    return $keypair;
}

function googleIdToken(array $claims = []): string
{
    $encode = fn (string $value) => rtrim(strtr(base64_encode($value), '+/', '-_'), '=');

    $header = $encode(json_encode(['alg' => 'RS256', 'typ' => 'JWT', 'kid' => 'google-test-key']));
    $payload = $encode(json_encode(array_merge([
        'iss' => 'https://accounts.google.com',
        'aud' => 'google-test-client',
        'sub' => 'google-sub-123',
        'iat' => time(),
        'exp' => time() + 3600,
        'email' => 'Abebe@Example.com',
        'email_verified' => true,
        'name' => 'Abebe Kebede',
        'picture' => 'https://cdn.example.com/abebe-google.jpg',
    ], $claims)));

    openssl_sign(
        $header.'.'.$payload,
        $signature,
        googleTestKeypair()['private'],
        OPENSSL_ALGO_SHA256,
    );

    return $header.'.'.$payload.'.'.$encode($signature);
}

function fakeGoogleEndpoints(string $idToken): void
{
    config([
        'services.google.client_id' => 'google-test-client',
        'services.google.client_secret' => 'test-secret',
    ]);

    $GLOBALS['google_test_id_token'] = $idToken;

    Http::fake([
        'oauth2.googleapis.com/token' => fn () => Http::response([
            'access_token' => 'test-access-token',
            'token_type' => 'Bearer',
            'expires_in' => 3600,
            'id_token' => $GLOBALS['google_test_id_token'],
        ]),
        'www.googleapis.com/oauth2/v3/certs' => Http::response(googleTestKeypair()['jwks']),
    ]);
}

function googleCallback($test, string $idToken, ?int $userId = null)
{
    fakeGoogleEndpoints($idToken);

    return $test->withSession(['google_auth' => [
        'state' => 'test-state',
        'code_verifier' => 'test-verifier',
        'user_id' => $userId,
    ]])->get('/auth/google/callback?code=test-code&state=test-state');
}

test('google redirect sends state, pkce and the right scopes', function () {
    config([
        'services.google.client_id' => 'google-test-client',
        'services.google.client_secret' => 'test-secret',
    ]);

    $response = $this->get('/auth/google');

    $response->assertRedirect();
    $url = $response->headers->get('Location');
    expect($url)->toContain('https://accounts.google.com/o/oauth2/v2/auth?')
        ->toContain('client_id=google-test-client')
        ->toContain('scope=openid+email+profile')
        ->toContain('response_type=code')
        ->toContain('code_challenge_method=S256')
        ->toContain('redirect_uri='.urlencode(route('auth.google.callback')));
    $response->assertSessionHas('google_auth');
});

test('google callback creates a verified account with no password and no phone', function () {
    Role::firstOrCreate(['name' => 'user']);

    $response = googleCallback($this, googleIdToken());

    // No verified phone yet, so complete-profile comes first.
    $response->assertRedirect(route('profile.complete', absolute: false));
    $this->assertAuthenticated();

    $user = User::sole();
    expect($user->googleId)->toBe('google-sub-123')
        ->and($user->name)->toBe('Abebe Kebede')
        ->and($user->email)->toBe('abebe@example.com')
        ->and($user->email_verified_at)->not->toBeNull()
        ->and($user->avatar_url)->toBe('https://cdn.example.com/abebe-google.jpg')
        ->and($user->password)->toBeNull()
        ->and($user->phone_number)->toBeNull()
        ->and($user->hasRole('user'))->toBeTrue();
});

test('returning google user is matched by subject id without a duplicate', function () {
    googleCallback($this, googleIdToken());
    $this->post('/logout');

    // Same subject, different email at Google: same account, and
    // the account email is not silently rewritten.
    googleCallback($this, googleIdToken(['email' => 'abebe-new@example.com']));

    $this->assertAuthenticated();
    expect(User::count())->toBe(1)
        ->and(User::sole()->email)->toBe('abebe@example.com');
});

test('verified email matching an existing account links google to it', function () {
    $existing = User::factory()->create([
        'email' => 'abebe@example.com',
        'email_verified_at' => null,
        'avatarUrl' => 'https://cdn.example.com/uploaded.jpg',
    ]);

    googleCallback($this, googleIdToken());

    $this->assertAuthenticatedAs($existing);
    expect(User::count())->toBe(1)
        ->and($existing->fresh()->googleId)->toBe('google-sub-123')
        ->and($existing->fresh()->email_verified_at)->not->toBeNull()
        // The uploaded avatar wins over the Google picture.
        ->and($existing->fresh()->avatar_url)->toBe('https://cdn.example.com/uploaded.jpg');
});

test('unverified google email is rejected and never links by email', function () {
    User::factory()->create(['email' => 'abebe@example.com']);

    $response = googleCallback($this, googleIdToken(['email_verified' => false]));

    $response->assertRedirect(route('login', absolute: false))
        ->assertSessionHas('status');
    $this->assertGuest();
    expect(User::sole()->googleId)->toBeNull();
});

test('google callback rejects a bad state and a cancelled login', function () {
    fakeGoogleEndpoints(googleIdToken());

    $this->withSession(['google_auth' => [
        'state' => 'real-state',
        'code_verifier' => 'test-verifier',
        'user_id' => null,
    ]])->get('/auth/google/callback?code=test-code&state=forged-state')
        ->assertRedirect(route('login', absolute: false));

    $this->withSession(['google_auth' => [
        'state' => 'test-state',
        'code_verifier' => 'test-verifier',
        'user_id' => null,
    ]])->get('/auth/google/callback?error=access_denied&state=test-state')
        ->assertRedirect(route('login', absolute: false));

    $this->assertGuest();
    expect(User::count())->toBe(0);
});

test('signed-in connect links google to the same account', function () {
    $user = User::factory()->create([
        'email' => 'other@example.com',
        'email_verified_at' => null,
    ]);

    $this->actingAs($user);
    $response = googleCallback($this, googleIdToken(), $user->id);

    $this->assertAuthenticatedAs($user);
    expect(User::count())->toBe(1)
        ->and($user->fresh()->googleId)->toBe('google-sub-123')
        // The account keeps its own email; Google did not verify it.
        ->and($user->fresh()->email)->toBe('other@example.com')
        ->and($user->fresh()->email_verified_at)->toBeNull();
});

test('signed-in connect rejects a google account owned by someone else', function () {
    $owner = User::factory()->create([
        'email' => 'abebe@example.com',
        'googleId' => 'google-sub-123',
    ]);
    $signedIn = User::factory()->create(['email' => 'signed-in@example.com']);

    $this->actingAs($signedIn);
    $response = googleCallback($this, googleIdToken(), $signedIn->id);

    $response->assertRedirect(route('profile.complete', absolute: false))
        ->assertSessionHas('status', 'That Google account belongs to a different ET COM account.');
    $this->assertAuthenticatedAs($signedIn);
    expect($signedIn->fresh()->googleId)->toBeNull()
        ->and($owner->fresh()->googleId)->toBe('google-sub-123');
});

test('unconfigured google login falls back to email outside local', function () {
    config([
        'services.google.client_id' => null,
        'services.google.client_secret' => null,
    ]);

    $this->get('/auth/google')
        ->assertRedirect(route('login', absolute: false))
        ->assertSessionHas('status', 'Google login is not set up yet. Continue with email.');

    $this->assertGuest();
    expect(User::count())->toBe(0);
});

test('fake google login works in the local environment only', function () {
    config([
        'services.google.client_id' => null,
        'services.google.client_secret' => null,
    ]);
    app()->detectEnvironment(fn () => 'local');

    $this->get('/auth/google')->assertRedirect(route('profile.complete', absolute: false));

    $this->assertAuthenticated();
    expect(User::sole()->email)->toBe('google-dev@etcom.test')
        ->and(User::sole()->email_verified_at)->not->toBeNull();
});

test('api google login returns a working sanctum token', function () {
    fakeGoogleEndpoints(googleIdToken());

    $response = $this->postJson('/api/v1/auth/google', [
        'id_token' => googleIdToken(),
    ]);

    $response->assertOk()
        ->assertJsonPath('data.user.email', 'abebe@example.com')
        ->assertJsonPath('data.user.has_google', true)
        ->assertJsonPath('data.token_type', 'Bearer');

    $this->withToken($response->json('data.token'))
        ->getJson('/api/v1/auth/me')
        ->assertOk()
        ->assertJsonPath('data.is_verified', true);
});

test('api google login rejects invalid, unverified and unconfigured cases', function () {
    fakeGoogleEndpoints(googleIdToken());

    $this->postJson('/api/v1/auth/google', [
        'id_token' => googleIdToken(['exp' => time() - 60]),
    ])->assertUnprocessable();

    $this->postJson('/api/v1/auth/google', [
        'id_token' => googleIdToken(['aud' => 'someone-else']),
    ])->assertUnprocessable();

    $this->postJson('/api/v1/auth/google', [
        'id_token' => googleIdToken(['iss' => 'https://example.com']),
    ])->assertUnprocessable();

    $this->postJson('/api/v1/auth/google', [
        'id_token' => googleIdToken(['email_verified' => false]),
    ])->assertUnprocessable();

    $forged = googleIdToken();
    $forged = substr($forged, 0, -4).'AAAA';
    $this->postJson('/api/v1/auth/google', [
        'id_token' => $forged,
    ])->assertUnprocessable();

    config([
        'services.google.client_id' => null,
        'services.google.client_secret' => null,
    ]);
    $this->postJson('/api/v1/auth/google', [
        'id_token' => googleIdToken(),
    ])->assertUnprocessable()
        ->assertJsonPath('message', 'Google login is not set up yet. Continue with email.');

    expect(User::count())->toBe(0);
});

test('login page shares whether google is configured', function () {
    $this->withoutVite();

    config([
        'services.google.client_id' => null,
        'services.google.client_secret' => null,
    ]);
    $this->get('/login')->assertOk()->assertInertia(fn ($page) => $page
        ->where('google.configured', false));

    config([
        'services.google.client_id' => 'google-test-client',
        'services.google.client_secret' => 'test-secret',
    ]);
    $this->get('/login')->assertOk()->assertInertia(fn ($page) => $page
        ->where('google.configured', true));
});
