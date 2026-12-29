<?php

use App\Models\User;
use Illuminate\Support\Facades\Mail;

beforeEach(function () {
    Mail::fake();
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

test('api profile patch after telegram sign-in', function () {
    // Telegram sign-in itself is covered by TelegramAuthTest and
    // MobileSocialAuthTest. Here a Sanctum token stands in for it.
    $user = User::factory()->create(['name' => null, 'phone_number' => null]);
    $token = $user->createToken('api')->plainTextToken;

    $this->withToken($token)
        ->patchJson('/api/v1/auth/profile', [
            'name' => 'Abebe Kebede',
            'phone_number' => '0912 345 678',
        ])
        ->assertOk()
        ->assertJsonPath('data.name', 'Abebe Kebede')
        ->assertJsonPath('data.phone_number', '+251912345678');
});

