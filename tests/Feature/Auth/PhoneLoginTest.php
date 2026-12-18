<?php

use App\Models\User;

test('users can log in with an ethiopian phone number', function () {
    $user = User::factory()->create([
        'phone_number' => '+251912345678',
        'email_verified_at' => now(),
    ]);

    $response = $this->post('/login', [
        'login' => '0912 345 678',
        'password' => 'password',
    ]);

    $this->assertAuthenticatedAs($user);
    $response->assertRedirect();
});

test('users can still log in with email', function () {
    $user = User::factory()->create(['email_verified_at' => now()]);

    $response = $this->post('/login', [
        'login' => $user->email,
        'password' => 'password',
    ]);

    $this->assertAuthenticatedAs($user);
    $response->assertRedirect();
});
