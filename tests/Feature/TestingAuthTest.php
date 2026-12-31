<?php

use Database\Seeders\RoleSeeder;
use Database\Seeders\UserSeeder;

beforeEach(function () {
    $this->seed(RoleSeeder::class);
    $this->seed(UserSeeder::class);
});

it('issues a sanctum token for each seeded automation role', function (string $role, string $email, string $expectedRole) {
    $response = $this->postJson('/api/v1/testing/auth/token', ['role' => $role]);

    $response->assertOk()
        ->assertJsonPath('data.user.email', $email)
        ->assertJsonPath('data.user.role', $expectedRole)
        ->assertJsonPath('data.token_type', 'Bearer');

    $token = $response->json('data.token');
    expect($token)->toBeString()->not->toBeEmpty();

    $this->withToken($token)
        ->getJson('/api/v1/auth/me')
        ->assertOk()
        ->assertJsonPath('data.email', $email);
})->with([
    'user' => ['user', 'user@etcom.test', 'user'],
    'seller2' => ['seller2', 'seller2@etcom.test', 'user'],
    'moderator' => ['moderator', 'moderator@etcom.test', 'moderator'],
    'admin' => ['admin', 'admin@etcom.test', 'admin'],
]);

it('rejects an unknown automation role', function () {
    $this->postJson('/api/v1/testing/auth/token', ['role' => 'superuser'])
        ->assertUnprocessable()
        ->assertJsonValidationErrors('role');

    $this->get('/testing/login/superuser')->assertNotFound();
});

it('logs a seeded role into a web session for UI tests', function () {
    $this->get('/testing/login/moderator')->assertRedirect('/');

    $this->assertAuthenticated();
    expect(auth()->user()->email)->toBe('moderator@etcom.test');
});

it('404s both testing auth routes in production', function () {
    app()->detectEnvironment(fn () => 'production');

    $this->postJson('/api/v1/testing/auth/token', ['role' => 'admin'])
        ->assertNotFound();
    $this->get('/testing/login/admin')->assertNotFound();
    $this->assertGuest();
});
