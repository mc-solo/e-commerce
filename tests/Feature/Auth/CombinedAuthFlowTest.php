<?php

use App\Models\OtpCode;
use App\Models\User;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Mail;

beforeEach(function () {
    Mail::fake();
    Http::fake(['*' => Http::response(['acknowledge' => 'success'], 200)]);
});

function latestOtpCodeFor(string $destination): ?OtpCode
{
    return OtpCode::where('destination', $destination)->latest()->first();
}

test('identifier check reports existing and new phone numbers', function () {
    User::factory()->create(['phone_number' => '+251912345678']);

    $this->postJson('/auth/identifier-check', [
        'channel' => 'phone',
        'identifier' => '0912 345 678',
    ])->assertOk()->assertJson(['exists' => true, 'channel' => 'phone']);

    $this->postJson('/auth/identifier-check', [
        'channel' => 'phone',
        'identifier' => '0712 345 678',
    ])->assertOk()->assertJson(['exists' => false]);
});

test('new phone user signs up with otp then sets password', function () {
    $this->postJson('/auth/otp/start', [
        'channel' => 'phone',
        'identifier' => '0912 345 678',
    ])->assertOk()->assertJson(['exists' => false]);

    $this->assertDatabaseMissing('users', ['phone_number' => '+251912345678']);

    // The plain code is only known to the delivery channel; seed a known
    // code the same way OtpService stores it to drive the verify step.
    $otp = latestOtpCodeFor('+251912345678');
    $otp->update(['code_hash' => Hash::make('123456')]);

    $this->postJson('/auth/otp/verify', ['code' => '123456'])
        ->assertOk()
        ->assertJson(['next' => 'set-password']);

    $this->postJson('/auth/set-password', ['password' => 'password123'])
        ->assertOk()
        ->assertJson(['next' => 'done']);

    $this->assertAuthenticated();
    $user = User::where('phone_number', '+251912345678')->first();
    expect($user)->not->toBeNull()
        ->and($user->name)->toBeNull()
        ->and($user->email)->toBeNull()
        ->and($user->phone_verified_at)->not->toBeNull();
});

test('existing user can log in with an otp code instead of password', function () {
    $user = User::factory()->create([
        'phone_number' => '+251912345678',
        'phone_verified_at' => now(),
    ]);

    $this->postJson('/auth/otp/start', [
        'channel' => 'phone',
        'identifier' => '+251912345678',
    ])->assertOk()->assertJson(['exists' => true]);

    latestOtpCodeFor('+251912345678')->update(['code_hash' => Hash::make('654321')]);

    $this->postJson('/auth/otp/verify', ['code' => '654321'])
        ->assertOk()
        ->assertJson(['next' => 'done']);

    $this->assertAuthenticatedAs($user);
});

test('minimal email registration still works through register endpoint', function () {
    $response = $this->post('/register', [
        'channel' => 'email',
        'identifier' => 'new@example.com',
        'password' => 'password123',
    ]);

    $this->assertAuthenticated();
    $response->assertRedirect(route('otp.verify', absolute: false));
    $this->assertDatabaseHas('users', ['email' => 'new@example.com', 'name' => null]);
});

test('profile completion saves name and missing identifier', function () {
    $user = User::factory()->create([
        'name' => null,
        'email' => null,
        'phone_number' => '+251912345678',
        'phone_verified_at' => now(),
    ]);

    $this->actingAs($user)
        ->post('/complete-profile', [
            'name' => 'Abebe Kebede',
            'email' => 'abebe@example.com',
        ])
        ->assertRedirect();

    expect($user->fresh()->name)->toBe('Abebe Kebede')
        ->and($user->fresh()->email)->toBe('abebe@example.com');
});

test('post flow opens, publish is gated until name and phone are present', function () {
    $user = User::factory()->create([
        'name' => null,
        'phone_number' => null,
        'email_verified_at' => now(),
    ]);
    $user->assignRole(\Spatie\Permission\Models\Role::firstOrCreate(['name' => 'user']));

    // Issue #50: sellers fill the flow first, gate is at publish.
    $this->withoutVite();
    $this->actingAs($user)->get('/products/create')->assertOk();
    $this->actingAs($user)
        ->post('/products', [])
        ->assertRedirect(route('profile.complete', absolute: false));
});

test('api minimal register and profile patch', function () {
    $response = $this->postJson('/api/v1/auth/register', [
        'channel' => 'phone',
        'identifier' => '0912 345 678',
        'password' => 'password123',
    ]);

    $response->assertCreated()
        ->assertJsonPath('data.user.phone_number', '+251912345678')
        ->assertJsonPath('data.user.name', null)
        ->assertJsonPath('data.user.email', null);

    $token = $response->json('data.token');

    $this->withToken($token)
        ->patchJson('/api/v1/auth/profile', [
            'name' => 'Abebe Kebede',
            'email' => 'abebe@example.com',
        ])
        ->assertOk()
        ->assertJsonPath('data.name', 'Abebe Kebede')
        ->assertJsonPath('data.email', 'abebe@example.com');
});

test('api identifier check and otp login', function () {
    User::factory()->create([
        'email' => 'abebe@example.com',
        'email_verified_at' => now(),
    ]);

    $this->postJson('/api/v1/auth/identifier-check', [
        'channel' => 'email',
        'identifier' => 'abebe@example.com',
    ])->assertOk()->assertJsonPath('data.exists', true);

    $this->postJson('/api/v1/auth/otp/start', [
        'channel' => 'email',
        'identifier' => 'abebe@example.com',
    ])->assertOk();

    latestOtpCodeFor('abebe@example.com')->update(['code_hash' => Hash::make('111222')]);

    $this->postJson('/api/v1/auth/otp/login', [
        'channel' => 'email',
        'identifier' => 'abebe@example.com',
        'code' => '111222',
    ])->assertOk()->assertJsonPath('data.user.email', 'abebe@example.com');
});
