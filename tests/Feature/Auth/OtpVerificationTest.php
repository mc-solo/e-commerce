<?php

use App\Mail\OtpCodeMail;
use App\Models\OtpCode;
use App\Models\User;
use App\Services\Otp\OtpException;
use App\Services\Otp\OtpService;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Mail;

function unverifiedUser(array $attributes = []): User
{
    return User::factory()->unverified()->create(array_merge([
        'phone_number' => '+251912345678',
        'phone_verified_at' => null,
    ], $attributes));
}

function makeOtp(User $user, string $code = '123456', string $channel = 'email', array $attributes = []): OtpCode
{
    return OtpCode::create(array_merge([
        'user_id' => $user->id,
        'channel' => $channel,
        'destination' => $user->email,
        'code_hash' => Hash::make($code),
        'expires_at' => now()->addMinutes(10),
        'attempts' => 0,
    ], $attributes));
}

test('registration normalizes ethiopian phone and redirects to otp verification', function () {
    $response = $this->post('/register', [
        'name' => 'Abebe Kebede',
        'email' => 'abebe@example.com',
        'phone_number' => '0912 345 678',
        'password' => 'password',
        'password_confirmation' => 'password',
    ]);

    $this->assertAuthenticated();
    $response->assertRedirect(route('otp.verify', absolute: false));
    expect(User::where('email', 'abebe@example.com')->value('phone_number'))->toBe('+251912345678');
});

test('registration rejects a non-ethiopian phone number', function () {
    $response = $this->post('/register', [
        'name' => 'Abebe Kebede',
        'email' => 'abebe@example.com',
        'phone_number' => '+1 (555) 123-4567',
        'password' => 'password',
        'password_confirmation' => 'password',
    ]);

    $response->assertSessionHasErrors('phone_number');
    $this->assertGuest();
});

test('registration rejects a phone number that is already registered', function () {
    unverifiedUser(['phone_number' => '+251912345678']);

    $response = $this->post('/register', [
        'name' => 'Abebe Kebede',
        'email' => 'abebe@example.com',
        'phone_number' => '0912345678',
        'password' => 'password',
        'password_confirmation' => 'password',
    ]);

    $response->assertSessionHasErrors('phone_number');
});

test('email otp is sent hashed and verifying it marks the email verified', function () {
    Mail::fake();
    $user = unverifiedUser();
    $sentCode = null;

    app(OtpService::class)->send($user);

    Mail::assertSent(OtpCodeMail::class, function (OtpCodeMail $mail) use (&$sentCode) {
        $sentCode = $mail->code;

        return true;
    });

    $otp = OtpCode::sole();
    expect($otp->channel)->toBe('email')
        ->and($otp->code_hash)->not->toBe($sentCode)
        ->and(Hash::check($sentCode, $otp->code_hash))->toBeTrue();

    $channel = app(OtpService::class)->verify($user, $sentCode);

    expect($channel)->toBe('email')
        ->and($user->fresh()->email_verified_at)->not->toBeNull()
        ->and($otp->fresh()->consumed_at)->not->toBeNull();
});

test('email otp send without an email address points to telegram', function () {
    $user = unverifiedUser(['email' => null]);

    expect(fn () => app(OtpService::class)->send($user))
        ->toThrow(OtpException::class, 'Telegram');
    expect(OtpCode::count())->toBe(0);
});

test('wrong codes count attempts and the code dies after five', function () {
    $user = unverifiedUser();
    $otp = makeOtp($user, '123456');

    foreach (range(1, 5) as $attempt) {
        expect(fn () => app(OtpService::class)->verify($user, '000000'))
            ->toThrow(OtpException::class);
    }

    expect($otp->fresh()->attempts)->toBe(5)
        ->and($otp->fresh()->consumed_at)->not->toBeNull();

    // Even the correct code no longer works.
    expect(fn () => app(OtpService::class)->verify($user, '123456'))
        ->toThrow(OtpException::class);
    expect($user->fresh()->email_verified_at)->toBeNull();
});

test('expired codes are rejected', function () {
    $user = unverifiedUser();
    makeOtp($user, '123456', 'email', ['expires_at' => now()->subMinute()]);

    expect(fn () => app(OtpService::class)->verify($user, '123456'))
        ->toThrow(OtpException::class, 'expired');
});

test('a code can only be used once', function () {
    $user = unverifiedUser();
    makeOtp($user, '123456');

    app(OtpService::class)->verify($user, '123456');

    expect(fn () => app(OtpService::class)->verify($user, '123456'))
        ->toThrow(OtpException::class);
});

test('resending within sixty seconds is blocked', function () {
    Mail::fake();
    $user = unverifiedUser();

    app(OtpService::class)->send($user);

    expect(fn () => app(OtpService::class)->send($user, 'email'))
        ->toThrow(OtpException::class, 'wait');

    $this->travel(61)->seconds();
    app(OtpService::class)->send($user);

    expect(OtpCode::count())->toBe(2);
});

test('unverified users are redirected from protected pages to otp verification', function () {
    $user = unverifiedUser();

    $this->actingAs($user)
        ->get('/settings/profile')
        ->assertRedirect(route('otp.verify', absolute: false));
});

test('verified users can open protected pages', function () {
    $user = unverifiedUser(['email_verified_at' => now()]);

    $this->actingAs($user)->get('/settings/profile')->assertOk();
});

test('phone-verified users can open protected pages without email verification', function () {
    $user = unverifiedUser(['phone_verified_at' => now()]);

    $this->actingAs($user)->get('/settings/profile')->assertOk();
});

test('login with an unverified account lands on otp verification', function () {
    $user = unverifiedUser();

    $this->post('/login', [
        'email' => $user->email,
        'password' => 'password',
    ])->assertRedirect(route('otp.verify', absolute: false));

    $this->assertAuthenticatedAs($user);
});

test('verify otp page renders and the full http flow verifies the user', function () {
    Mail::fake();
    $user = unverifiedUser();

    $this->actingAs($user)->get('/verify-otp')->assertOk();

    $this->actingAs($user)
        ->post('/verify-otp/send', ['channel' => 'email'])
        ->assertSessionHas('status', 'code-sent');

    $sentCode = null;
    Mail::assertSent(OtpCodeMail::class, function (OtpCodeMail $mail) use (&$sentCode) {
        $sentCode = $mail->code;

        return true;
    });

    // Email is verified; the phone still needs a Telegram share
    // before posting, so the flow lands on complete-profile.
    $this->actingAs($user)
        ->post('/verify-otp', ['code' => $sentCode])
        ->assertRedirect(route('profile.complete', absolute: false));

    expect($user->fresh()->email_verified_at)->not->toBeNull();
});
