<?php

use App\Models\MobileAuthAttempt;
use App\Models\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;

/**
 * Mobile social sign-in contract tests (Telegram and Google).
 * Provider token and JWKS endpoints are faked with a real RSA
 * keypair; no real provider calls, no real credentials.
 *
 * Contract: start returns an attempt plus authorization URL,
 * the browser flow finishes on a plain done page, and exchange
 * with the app verifier returns the Sanctum token exactly once.
 */
function mobileTestKeypair(): array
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
                'kid' => 'mobile-test-key',
                'use' => 'sig',
                'alg' => 'RS256',
                'n' => $encode($details['rsa']['n']),
                'e' => $encode($details['rsa']['e']),
            ]]],
        ];
    }

    return $keypair;
}

function mobileSignedToken(array $claims): string
{
    $encode = fn (string $value) => rtrim(strtr(base64_encode($value), '+/', '-_'), '=');

    $header = $encode(json_encode(['alg' => 'RS256', 'typ' => 'JWT', 'kid' => 'mobile-test-key']));
    $payload = $encode(json_encode($claims));

    openssl_sign($header.'.'.$payload, $signature, mobileTestKeypair()['private'], OPENSSL_ALGO_SHA256);

    return $header.'.'.$payload.'.'.$encode($signature);
}

function mobileTelegramToken(array $claims = []): string
{
    return mobileSignedToken(array_merge([
        'iss' => 'https://oauth.telegram.org',
        'aud' => '123456789',
        'sub' => '555000111222333',
        'iat' => time(),
        'exp' => time() + 3600,
        'id' => 987654321,
        'name' => 'Abebe Kebede',
        'preferred_username' => 'abebe_k',
        'phone_number' => '251912345678',
        'phone_number_verified' => true,
    ], $claims));
}

function mobileGoogleToken(array $claims = []): string
{
    return mobileSignedToken(array_merge([
        'iss' => 'https://accounts.google.com',
        'aud' => 'google-test-client',
        'sub' => 'google-sub-123',
        'iat' => time(),
        'exp' => time() + 3600,
        'email' => 'abebe@example.com',
        'email_verified' => true,
        'name' => 'Abebe Kebede',
    ], $claims));
}

function fakeMobileProviders(): void
{
    config([
        'services.telegram.client_id' => '123456789',
        'services.telegram.client_secret' => 'test-secret',
        'services.google.client_id' => 'google-test-client',
        'services.google.client_secret' => 'test-secret',
    ]);

    Http::fake([
        'oauth.telegram.org/token' => fn () => Http::response([
            'access_token' => 'test-access-token',
            'token_type' => 'Bearer',
            'id_token' => mobileTelegramToken(),
        ]),
        'oauth.telegram.org/.well-known/jwks.json' => Http::response(mobileTestKeypair()['jwks']),
        'oauth2.googleapis.com/token' => fn () => Http::response([
            'access_token' => 'test-access-token',
            'token_type' => 'Bearer',
            'id_token' => mobileGoogleToken(),
        ]),
        'www.googleapis.com/oauth2/v3/certs' => Http::response(mobileTestKeypair()['jwks']),
    ]);
}

function mobileAppVerifier(): string
{
    return str_repeat('v', 64);
}

function mobileAppChallenge(): string
{
    return rtrim(strtr(base64_encode(hash('sha256', mobileAppVerifier(), true)), '+/', '-_'), '=');
}

function mobileStart($test, string $provider): array
{
    $response = $test->postJson("/api/v1/auth/{$provider}/mobile/start", [
        'code_challenge' => mobileAppChallenge(),
    ]);

    $response->assertCreated()
        ->assertJsonPath('data.expires_in', 600)
        ->assertJsonStructure(['data' => ['attempt_id', 'authorization_url', 'expires_in']]);

    return [$response->json('data.attempt_id'), $response->json('data.authorization_url')];
}

/** Open the authorization URL like the system browser; returns the provider state. */
function mobileBrowserStart($test, string $authorizationUrl): string
{
    $response = $test->get($authorizationUrl);
    $response->assertRedirect();

    parse_str((string) parse_url($response->headers->get('Location'), PHP_URL_QUERY), $query);

    return (string) $query['state'];
}

function mobileExchange($test, string $provider, string $attemptId, ?string $verifier = null)
{
    return $test->postJson("/api/v1/auth/{$provider}/mobile/exchange", [
        'attempt_id' => $attemptId,
        'code_verifier' => $verifier ?? mobileAppVerifier(),
    ]);
}

test('mobile start creates an attempt for both providers', function () {
    foreach (['telegram', 'google'] as $provider) {
        [$attemptId, $authorizationUrl] = mobileStart($this, $provider);

        expect($authorizationUrl)->toContain("/auth/{$provider}/mobile/{$attemptId}");

        $attempt = MobileAuthAttempt::find($attemptId);
        expect($attempt->provider)->toBe($provider)
            ->and($attempt->status)->toBe('pending')
            ->and($attempt->code_challenge)->toBe(mobileAppChallenge())
            ->and($attempt->expires_at->isFuture())->toBeTrue();
    }
});

test('mobile start validates the challenge and the provider', function () {
    $this->postJson('/api/v1/auth/telegram/mobile/start', [])
        ->assertUnprocessable()->assertJsonValidationErrors('code_challenge');

    $this->postJson('/api/v1/auth/telegram/mobile/start', ['code_challenge' => 'too-short'])
        ->assertUnprocessable()->assertJsonValidationErrors('code_challenge');

    $this->postJson('/api/v1/auth/telegram/mobile/start', ['code_challenge' => str_repeat('!', 43)])
        ->assertUnprocessable()->assertJsonValidationErrors('code_challenge');

    $this->postJson('/api/v1/auth/facebook/mobile/start', ['code_challenge' => mobileAppChallenge()])
        ->assertNotFound();

    expect(MobileAuthAttempt::count())->toBe(0);
});

test('mobile browser start redirects to telegram with hashed state stored', function () {
    fakeMobileProviders();
    [$attemptId, $authorizationUrl] = mobileStart($this, 'telegram');

    $response = $this->get($authorizationUrl);

    $response->assertRedirect();
    $url = $response->headers->get('Location');
    expect($url)->toContain('https://oauth.telegram.org/auth?')
        ->toContain('scope=openid+profile+phone')
        ->toContain('code_challenge_method=S256')
        ->toContain('redirect_uri='.urlencode(route('auth.telegram.callback')));

    parse_str((string) parse_url($url, PHP_URL_QUERY), $query);
    $attempt = MobileAuthAttempt::find($attemptId);
    expect($attempt->state_hash)->toBe(hash('sha256', $query['state']))
        ->and($attempt->state_hash)->not->toBe($query['state'])
        ->and($attempt->provider_code_verifier)->not->toBeEmpty();

    // The server verifier is encrypted at rest.
    $raw = DB::table('mobile_auth_attempts')->where('id', $attemptId)->value('provider_code_verifier');
    expect($raw)->not->toBe($attempt->provider_code_verifier);
});

test('mobile browser start redirects to google with the right params', function () {
    fakeMobileProviders();
    [$attemptId, $authorizationUrl] = mobileStart($this, 'google');

    $response = $this->get($authorizationUrl);

    $response->assertRedirect();
    $url = $response->headers->get('Location');
    expect($url)->toContain('https://accounts.google.com/o/oauth2/v2/auth?')
        ->toContain('scope=openid+email+profile')
        ->toContain('response_type=code')
        ->toContain('code_challenge_method=S256')
        ->toContain('redirect_uri='.urlencode(route('auth.google.callback')));
});

test('mobile telegram flow completes and exchange returns the token once', function () {
    fakeMobileProviders();
    [$attemptId, $authorizationUrl] = mobileStart($this, 'telegram');
    $state = mobileBrowserStart($this, $authorizationUrl);

    $callback = $this->get("/auth/telegram/callback?code=test-code&state={$state}");
    $callback->assertRedirect(route('auth.mobile.done', ['provider' => 'telegram']));

    // Done page: plain message plus etcom button, no secrets.
    $done = $this->get(route('auth.mobile.done', ['provider' => 'telegram']));
    $done->assertOk()
        ->assertSee('You are signed in. Return to the ET COM app.')
        ->assertSee('href="etcom://auth/telegram"', false)
        ->assertDontSee($attemptId)
        ->assertDontSee('Bearer');

    expect(MobileAuthAttempt::find($attemptId)->status)->toBe('complete')
        ->and(User::sole()->telegram_id)->toBe('987654321');

    $exchange = mobileExchange($this, 'telegram', $attemptId);
    $exchange->assertOk()
        ->assertJsonPath('data.user.telegram_username', 'abebe_k')
        ->assertJsonPath('data.token_type', 'Bearer');

    $this->withToken($exchange->json('data.token'))
        ->getJson('/api/v1/auth/me')->assertOk();

    mobileExchange($this, 'telegram', $attemptId)
        ->assertStatus(409)
        ->assertJsonPath('data.status', 'consumed');
});

test('mobile google flow completes and exchange returns the token', function () {
    fakeMobileProviders();
    [$attemptId, $authorizationUrl] = mobileStart($this, 'google');
    $state = mobileBrowserStart($this, $authorizationUrl);

    $this->get("/auth/google/callback?code=test-code&state={$state}")
        ->assertRedirect(route('auth.mobile.done', ['provider' => 'google']));

    $this->get(route('auth.mobile.done', ['provider' => 'google']))
        ->assertOk()
        ->assertSee('href="etcom://auth/google"', false)
        ->assertDontSee($attemptId);

    mobileExchange($this, 'google', $attemptId)
        ->assertOk()
        ->assertJsonPath('data.user.email', 'abebe@example.com')
        ->assertJsonPath('data.user.has_google', true)
        ->assertJsonPath('data.token_type', 'Bearer');

    expect(User::sole()->googleId)->toBe('google-sub-123')
        ->and(User::sole()->email_verified_at)->not->toBeNull();
});

test('exchange while pending returns 202', function () {
    [$attemptId] = mobileStart($this, 'telegram');

    mobileExchange($this, 'telegram', $attemptId)
        ->assertStatus(202)
        ->assertJsonPath('message', 'Waiting for sign-in to finish.')
        ->assertJsonPath('data.status', 'pending');
});

test('wrong verifier is rejected and does not consume the attempt', function () {
    fakeMobileProviders();
    [$attemptId, $authorizationUrl] = mobileStart($this, 'telegram');
    $state = mobileBrowserStart($this, $authorizationUrl);
    $this->get("/auth/telegram/callback?code=test-code&state={$state}");

    mobileExchange($this, 'telegram', $attemptId, str_repeat('x', 64))
        ->assertUnprocessable();

    expect(MobileAuthAttempt::find($attemptId)->status)->toBe('complete');

    mobileExchange($this, 'telegram', $attemptId)->assertOk();
});

test('expired attempt exchange returns 410', function () {
    [$attemptId] = mobileStart($this, 'google');
    MobileAuthAttempt::whereKey($attemptId)->update(['expires_at' => now()->subMinute()]);

    mobileExchange($this, 'google', $attemptId)
        ->assertStatus(410)
        ->assertJsonPath('data.status', 'expired');

    // The browser start page also refuses an expired attempt.
    $this->get("/auth/google/mobile/{$attemptId}")
        ->assertRedirect(route('auth.mobile.failed', ['provider' => 'google']));
});

test('cancelled callback marks the attempt failed and exchange returns 422', function () {
    fakeMobileProviders();
    [$attemptId, $authorizationUrl] = mobileStart($this, 'google');
    $state = mobileBrowserStart($this, $authorizationUrl);

    $this->get("/auth/google/callback?error=access_denied&state={$state}")
        ->assertRedirect(route('auth.mobile.failed', ['provider' => 'google']));

    $this->get(route('auth.mobile.failed', ['provider' => 'google']))
        ->assertOk()
        ->assertSee('Sign-in was cancelled. Return to the ET COM app and try again.')
        ->assertSee('href="etcom://auth/google"', false);

    expect(MobileAuthAttempt::find($attemptId)->status)->toBe('failed');

    mobileExchange($this, 'google', $attemptId)
        ->assertUnprocessable()
        ->assertJsonPath('data.status', 'failed');
});

test('unknown attempt and provider mismatch return 404', function () {
    [$attemptId] = mobileStart($this, 'telegram');

    mobileExchange($this, 'telegram', '00000000-0000-0000-0000-000000000000')
        ->assertNotFound();

    mobileExchange($this, 'google', $attemptId)
        ->assertNotFound();

    $this->get("/auth/google/mobile/{$attemptId}")->assertNotFound();
    $this->get('/auth/telegram/mobile/00000000-0000-0000-0000-000000000000')->assertNotFound();
});

test('exchange validates its payload', function () {
    $this->postJson('/api/v1/auth/telegram/mobile/exchange', [])
        ->assertUnprocessable()
        ->assertJsonValidationErrors(['attempt_id', 'code_verifier']);
});

test('unknown callback state keeps the web cancelled behaviour', function () {
    fakeMobileProviders();

    $this->get('/auth/telegram/callback?code=test-code&state=unknown-state')
        ->assertRedirect(route('login', absolute: false))
        ->assertSessionHas('status', 'Telegram login was cancelled. Please try again.');

    $this->get('/auth/google/callback?code=test-code&state=unknown-state')
        ->assertRedirect(route('login', absolute: false))
        ->assertSessionHas('status', 'Google login was cancelled. Please try again.');

    $this->assertGuest();
    expect(User::count())->toBe(0);
});

test('unconfigured provider fails the attempt with a plain page', function () {
    config([
        'services.google.client_id' => null,
        'services.google.client_secret' => null,
    ]);

    [$attemptId, $authorizationUrl] = mobileStart($this, 'google');

    $this->get($authorizationUrl)
        ->assertOk()
        ->assertSee('Google sign-in is not set up yet. Return to the ET COM app and continue with email.')
        ->assertSee('href="etcom://auth/google"', false);

    expect(MobileAuthAttempt::find($attemptId)->status)->toBe('failed');

    mobileExchange($this, 'google', $attemptId)
        ->assertUnprocessable()
        ->assertJsonPath('data.status', 'failed');
});

test('local fake completes a mobile attempt only in local', function () {
    config([
        'services.telegram.client_id' => null,
        'services.telegram.client_secret' => null,
    ]);
    [$attemptId, $authorizationUrl] = mobileStart($this, 'telegram');

    app()->detectEnvironment(fn () => 'local');

    $this->get($authorizationUrl)
        ->assertRedirect(route('auth.mobile.done', ['provider' => 'telegram']));

    mobileExchange($this, 'telegram', $attemptId)
        ->assertOk()
        ->assertJsonPath('data.user.telegram_username', 'etcom_dev');
});

test('suspended account can still log in through mobile telegram', function () {
    fakeMobileProviders();
    User::factory()->create([
        'telegram_id' => '987654321',
        'phone_number' => '+251912345678',
        'phone_verified_at' => now(),
        'suspended_at' => now(),
    ]);

    [$attemptId, $authorizationUrl] = mobileStart($this, 'telegram');
    $state = mobileBrowserStart($this, $authorizationUrl);
    $this->get("/auth/telegram/callback?code=test-code&state={$state}");

    mobileExchange($this, 'telegram', $attemptId)
        ->assertOk()
        ->assertJsonPath('data.user.is_suspended', true);
});
