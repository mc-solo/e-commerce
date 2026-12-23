<?php

use App\Models\User;
use Illuminate\Support\Facades\Http;
use Spatie\Permission\Models\Role;

/**
 * Telegram OIDC tests. A real RSA keypair stands in for Telegram:
 * ID tokens are signed RS256 and the JWKS + token endpoints are
 * faked, so signature, iss, aud and exp validation all run for real.
 */
function telegramTestKeypair(): array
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
                'kid' => 'test-key',
                'use' => 'sig',
                'alg' => 'RS256',
                'n' => $encode($details['rsa']['n']),
                'e' => $encode($details['rsa']['e']),
            ]]],
        ];
    }

    return $keypair;
}

function telegramIdToken(array $claims = []): string
{
    $encode = fn (string $value) => rtrim(strtr(base64_encode($value), '+/', '-_'), '=');

    $header = $encode(json_encode(['alg' => 'RS256', 'typ' => 'JWT', 'kid' => 'test-key']));
    $payload = $encode(json_encode(array_merge([
        'iss' => 'https://oauth.telegram.org',
        'aud' => '123456789',
        'sub' => '555000111222333',
        'iat' => time(),
        'exp' => time() + 3600,
        'id' => 987654321,
        'name' => 'Abebe Kebede',
        'preferred_username' => 'abebe_k',
        'picture' => 'https://cdn.example.com/abebe.jpg',
        'phone_number' => '251912345678',
        'phone_number_verified' => true,
    ], $claims)));

    openssl_sign(
        $header.'.'.$payload,
        $signature,
        telegramTestKeypair()['private'],
        OPENSSL_ALGO_SHA256,
    );

    return $header.'.'.$payload.'.'.$encode($signature);
}

function fakeTelegramEndpoints(string $idToken): void
{
    config([
        'services.telegram.client_id' => '123456789',
        'services.telegram.client_secret' => 'test-secret',
    ]);

    // Holder so a second login in the same test can swap the token;
    // Http::fake stubs stack and the first match wins.
    $GLOBALS['telegram_test_id_token'] = $idToken;

    Http::fake([
        'oauth.telegram.org/token' => fn () => Http::response([
            'access_token' => 'test-access-token',
            'token_type' => 'Bearer',
            'expires_in' => 3600,
            'id_token' => $GLOBALS['telegram_test_id_token'],
        ]),
        'oauth.telegram.org/.well-known/jwks.json' => Http::response(telegramTestKeypair()['jwks']),
    ]);
}

function telegramCallback($test, string $idToken)
{
    fakeTelegramEndpoints($idToken);

    return $test->withSession(['telegram_auth' => [
        'state' => 'test-state',
        'code_verifier' => 'test-verifier',
        'user_id' => null,
    ]])->get('/auth/telegram/callback?code=test-code&state=test-state');
}

test('telegram redirect sends state, pkce and the right scopes', function () {
    config([
        'services.telegram.client_id' => '123456789',
        'services.telegram.client_secret' => 'test-secret',
    ]);

    $response = $this->get('/auth/telegram');

    $response->assertRedirect();
    $url = $response->headers->get('Location');
    expect($url)->toContain('https://oauth.telegram.org/auth?')
        ->toContain('client_id=123456789')
        ->toContain('scope=openid+profile+phone')
        ->toContain('code_challenge_method=S256')
        ->not->toContain('bot_access');
    $response->assertSessionHas('telegram_auth');
});

test('telegram callback creates a verified account with no password', function () {
    $response = telegramCallback($this, telegramIdToken());

    $response->assertRedirect(route('home', absolute: false));
    $this->assertAuthenticated();

    $user = User::sole();
    expect($user->telegram_id)->toBe('987654321')
        ->and($user->telegram_username)->toBe('abebe_k')
        ->and($user->name)->toBe('Abebe Kebede')
        ->and($user->phone_number)->toBe('+251912345678')
        ->and($user->phone_verified_at)->not->toBeNull()
        ->and($user->telegram_linked_at)->not->toBeNull()
        ->and($user->telegram_photo_url)->toBe('https://cdn.example.com/abebe.jpg')
        ->and($user->avatar_url)->toBe('https://cdn.example.com/abebe.jpg')
        ->and($user->password)->toBeNull()
        ->and($user->email)->toBeNull();
});

test('returning telegram user logs in without a duplicate account', function () {
    telegramCallback($this, telegramIdToken());
    $this->post('/logout');

    telegramCallback($this, telegramIdToken(['preferred_username' => 'abebe_new']));

    $this->assertAuthenticated();
    expect(User::count())->toBe(1)
        ->and(User::sole()->telegram_username)->toBe('abebe_new');
});

test('verified phone matching an existing account links telegram to it', function () {
    $existing = User::factory()->create([
        'email' => 'abebe@example.com',
        'phone_number' => '+251912345678',
        'phone_verified_at' => null,
    ]);

    telegramCallback($this, telegramIdToken());

    $this->assertAuthenticatedAs($existing);
    expect(User::count())->toBe(1)
        ->and($existing->fresh()->telegram_id)->toBe('987654321')
        ->and($existing->fresh()->phone_verified_at)->not->toBeNull();
});

test('declined phone share creates the account but posting is blocked with a re-ask', function () {
    Role::firstOrCreate(['name' => 'user']);

    $response = telegramCallback($this, telegramIdToken([
        'phone_number' => null,
        'phone_number_verified' => null,
    ]));

    $this->assertAuthenticated();
    $response->assertRedirect(route('profile.complete', absolute: false));

    $user = User::sole();
    $user->assignRole('user');
    expect($user->phone_number)->toBeNull()
        ->and($user->phone_verified_at)->toBeNull();

    // Browsing works, publishing asks for the phone share again.
    $this->withoutVite();
    $this->get('/')->assertOk();
    $this->post('/products', [])
        ->assertRedirect(route('profile.complete', absolute: false))
        ->assertSessionHas('status');
});

test('telegram callback rejects a bad state', function () {
    fakeTelegramEndpoints(telegramIdToken());

    $this->withSession(['telegram_auth' => [
        'state' => 'real-state',
        'code_verifier' => 'test-verifier',
        'user_id' => null,
    ]])->get('/auth/telegram/callback?code=test-code&state=forged-state')
        ->assertRedirect(route('login', absolute: false));

    $this->assertGuest();
    expect(User::count())->toBe(0);
});

test('api telegram login returns a working sanctum token', function () {
    fakeTelegramEndpoints(telegramIdToken());

    $response = $this->postJson('/api/v1/auth/telegram', [
        'id_token' => telegramIdToken(),
    ]);

    $response->assertOk()
        ->assertJsonPath('data.user.telegram_username', 'abebe_k')
        ->assertJsonPath('data.user.phone_number', '+251912345678')
        ->assertJsonPath('data.user.has_telegram', true)
        ->assertJsonPath('data.token_type', 'Bearer');

    $this->withToken($response->json('data.token'))
        ->getJson('/api/v1/auth/me')
        ->assertOk()
        ->assertJsonPath('data.is_verified', true);
});

test('api telegram login rejects expired, wrong audience and forged tokens', function () {
    fakeTelegramEndpoints(telegramIdToken());

    $this->postJson('/api/v1/auth/telegram', [
        'id_token' => telegramIdToken(['exp' => time() - 60]),
    ])->assertUnprocessable();

    $this->postJson('/api/v1/auth/telegram', [
        'id_token' => telegramIdToken(['aud' => '999999999']),
    ])->assertUnprocessable();

    $forged = telegramIdToken();
    $forged = substr($forged, 0, -4).'AAAA';
    $this->postJson('/api/v1/auth/telegram', [
        'id_token' => $forged,
    ])->assertUnprocessable();

    expect(User::count())->toBe(0);
});

test('telegram account can set a first password without a current one', function () {
    telegramCallback($this, telegramIdToken());
    $user = User::sole();

    $this->actingAs($user)->put('/settings/password', [
        'password' => 'new-password-123',
        'password_confirmation' => 'new-password-123',
    ])->assertSessionHasNoErrors();

    expect($user->fresh()->hasPassword())->toBeTrue();
});

test('unconfigured telegram login falls back to email outside local', function () {
    config([
        'services.telegram.client_id' => null,
        'services.telegram.client_secret' => null,
    ]);

    $this->get('/auth/telegram')
        ->assertRedirect(route('login', absolute: false))
        ->assertSessionHas('status');

    $this->assertGuest();
});

test('fake telegram login works in the local environment only', function () {
    config([
        'services.telegram.client_id' => null,
        'services.telegram.client_secret' => null,
    ]);
    app()->detectEnvironment(fn () => 'local');

    $this->get('/auth/telegram')->assertRedirect(route('home', absolute: false));

    $this->assertAuthenticated();
    expect(User::sole()->telegram_username)->toBe('etcom_dev')
        ->and(User::sole()->phone_verified_at)->not->toBeNull();
});

test('telegram picture refreshes on login and never overwrites a user-set avatar', function () {
    telegramCallback($this, telegramIdToken());
    $this->post('/logout');

    // Picture changed on Telegram: avatar follows.
    telegramCallback($this, telegramIdToken(['picture' => 'https://cdn.example.com/abebe-2.jpg']));
    expect(User::sole()->avatar_url)->toBe('https://cdn.example.com/abebe-2.jpg');
    $this->post('/logout');

    // A user-set avatar wins over the Telegram picture.
    User::sole()->forceFill(['avatarUrl' => 'https://cdn.example.com/uploaded.jpg'])->save();
    telegramCallback($this, telegramIdToken(['picture' => 'https://cdn.example.com/abebe-3.jpg']));

    $user = User::sole();
    expect($user->telegram_photo_url)->toBe('https://cdn.example.com/abebe-3.jpg')
        ->and($user->avatar_url)->toBe('https://cdn.example.com/uploaded.jpg');
});

test('missing telegram picture falls back to initials and api avatar_url is null', function () {
    fakeTelegramEndpoints(telegramIdToken(['picture' => null]));

    $this->postJson('/api/v1/auth/telegram', [
        'id_token' => telegramIdToken(['picture' => null]),
    ])->assertOk()
        ->assertJsonPath('data.user.avatar_url', null)
        ->assertJsonPath('data.user.telegram_photo_url', null);

    expect(User::sole()->avatar_url)->toBeNull();
});

function telegramTokenLogin($test, string $idToken, ?string $sessionNonce = 'test-nonce')
{
    fakeTelegramEndpoints($idToken);

    $request = $sessionNonce === null
        ? $test
        : $test->withSession(['telegram_login_nonce' => $sessionNonce]);

    return $request->postJson('/auth/telegram/token', ['id_token' => $idToken]);
}

test('login library token logs in and returns the home destination', function () {
    $response = telegramTokenLogin($this, telegramIdToken(['nonce' => 'test-nonce']));

    $response->assertOk()->assertJsonPath('redirect', route('home'));
    $this->assertAuthenticated();
    $response->assertSessionMissing('telegram_login_nonce');

    $user = User::sole();
    expect($user->telegram_id)->toBe('987654321')
        ->and($user->phone_number)->toBe('+251912345678')
        ->and($user->phone_verified_at)->not->toBeNull();
});

test('login library token without phone returns the profile complete destination', function () {
    $response = telegramTokenLogin($this, telegramIdToken([
        'nonce' => 'test-nonce',
        'phone_number' => null,
        'phone_number_verified' => null,
    ]));

    $response->assertOk()->assertJsonPath('redirect', route('profile.complete'));
    $this->assertAuthenticated();
    expect(User::sole()->phone_verified_at)->toBeNull();
});

test('login library token rejects an invalid token and issues a fresh nonce', function () {
    $forged = telegramIdToken(['nonce' => 'test-nonce']);
    $forged = substr($forged, 0, -4).'AAAA';

    $response = telegramTokenLogin($this, $forged);

    $response->assertUnprocessable()->assertJsonStructure(['message', 'nonce']);
    $this->assertGuest();
    expect(User::count())->toBe(0)
        ->and($response->json('nonce'))->not->toBe('test-nonce');
    $response->assertSessionHas('telegram_login_nonce', $response->json('nonce'));
});

test('login library token rejects a nonce mismatch', function () {
    $response = telegramTokenLogin($this, telegramIdToken(['nonce' => 'other-nonce']));

    $response->assertUnprocessable();
    $this->assertGuest();
    expect(User::count())->toBe(0);
});

test('signed-in phone re-ask links telegram to the same account', function () {
    $user = User::factory()->create([
        'email' => 'abebe@example.com',
        'phone_number' => null,
        'phone_verified_at' => null,
    ]);

    $response = telegramTokenLogin(
        $this->actingAs($user),
        telegramIdToken(['nonce' => 'test-nonce']),
    );

    $response->assertOk()->assertJsonPath('redirect', route('home'));
    $this->assertAuthenticatedAs($user);
    expect(User::count())->toBe(1)
        ->and($user->fresh()->telegram_id)->toBe('987654321')
        ->and($user->fresh()->phone_number)->toBe('+251912345678')
        ->and($user->fresh()->phone_verified_at)->not->toBeNull();
});

test('signed-in phone re-ask rejects a different telegram account', function () {
    $telegramOwner = User::factory()->create([
        'telegram_id' => '987654321',
        'phone_number' => '+251912345678',
        'phone_verified_at' => now(),
    ]);
    $signedIn = User::factory()->create([
        'email' => 'other@example.com',
        'phone_number' => null,
        'phone_verified_at' => null,
    ]);

    $response = telegramTokenLogin(
        $this->actingAs($signedIn),
        telegramIdToken(['nonce' => 'test-nonce']),
    );

    $response->assertUnprocessable()
        ->assertJsonPath('message', 'That Telegram account belongs to a different ET COM account. Share the phone number of this account to post.');
    $this->assertAuthenticatedAs($signedIn);
    expect(User::count())->toBe(2)
        ->and($signedIn->fresh()->telegram_id)->toBeNull()
        ->and($signedIn->fresh()->phone_number)->toBeNull()
        ->and($telegramOwner->fresh()->phone_number)->toBe('+251912345678');
});

test('login page shares the telegram client id and a session nonce', function () {
    config(['services.telegram.client_id' => '123456789']);

    $this->withoutVite();
    $response = $this->get('/login');

    $response->assertOk()->assertInertia(fn ($page) => $page
        ->where('telegram.client_id', 123456789)
        ->where('telegram.nonce', fn ($nonce) => is_string($nonce) && $nonce !== ''));
    $response->assertSessionHas('telegram_login_nonce');
});
