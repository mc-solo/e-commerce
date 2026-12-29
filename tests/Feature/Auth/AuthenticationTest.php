<?php

use App\Models\User;

test('login screen can be rendered', function () {
    $response = $this->get('/login');

    $response->assertStatus(200);
});

test('telegram is the only sign-in option on web and api', function () {
    // Issue #76: no email or password login, no register page,
    // no password reset, no email code sign-in.
    $this->post('/login', ['email' => 'abebe@example.com', 'password' => 'password'])
        ->assertStatus(405);
    $this->get('/register')->assertRedirect('/login');
    $this->post('/register', ['identifier' => 'abebe@example.com', 'password' => 'password123'])
        ->assertRedirect('/login');
    $this->get('/forgot-password')->assertRedirect('/login');
    $this->get('/reset-password/some-token')->assertRedirect('/login');
    $this->post('/forgot-password', ['email' => 'abebe@example.com'])->assertRedirect('/login');
    $this->postJson('/auth/identifier-check', ['identifier' => 'abebe@example.com'])
        ->assertNotFound();
    $this->postJson('/api/v1/auth/register', ['identifier' => 'abebe@example.com', 'password' => 'password123'])
        ->assertNotFound();
    $this->postJson('/api/v1/auth/login', ['login' => 'abebe@example.com', 'password' => 'password'])
        ->assertNotFound();
    $this->postJson('/api/v1/auth/otp/start', ['identifier' => 'abebe@example.com'])
        ->assertNotFound();
    $this->postJson('/api/v1/auth/otp/login', ['identifier' => 'abebe@example.com', 'code' => '123456'])
        ->assertNotFound();

    $this->assertGuest();
});

test('users can logout', function () {
    $user = User::factory()->create();

    $response = $this->actingAs($user)->post('/logout');

    $this->assertGuest();
    $response->assertRedirect('/');
});
