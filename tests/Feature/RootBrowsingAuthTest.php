<?php

use App\Models\User;
use Spatie\Permission\Models\Role;

/**
 * Issue #68: browsing lives at /, and the /home change must not
 * break auth. Root stays public for every user state, guests
 * asking for protected sidebar pages return there after login,
 * and no auth flow redirects to /home or loops with /login.
 */

function rootAuthUser(array $attrs = [], string $role = 'user'): User
{
    $user = User::factory()->create(array_merge([
        'name' => 'Abebe Kebede',
        'phone_number' => '+2519'.random_int(10000000, 99999999),
    ], $attrs));
    $user->forceFill([
        'email_verified_at' => array_key_exists('email_verified_at', $attrs) ? $attrs['email_verified_at'] : now(),
        'phone_verified_at' => array_key_exists('phone_verified_at', $attrs) ? $attrs['phone_verified_at'] : now(),
    ])->save();
    $user->assignRole(Role::firstOrCreate(['name' => $role]));

    return $user;
}

test('root is public for guests, unverified, telegram without phone and verified users', function () {
    $this->get('/')->assertOk()
        ->assertInertia(fn ($page) => $page->component('home')->has('products'));

    $unverified = rootAuthUser(['email_verified_at' => null, 'phone_verified_at' => null]);
    $this->actingAs($unverified)->get('/')->assertOk();

    $telegramNoPhone = rootAuthUser([
        'telegram_id' => '987654321',
        'email' => null,
        'phone_number' => null,
        'email_verified_at' => null,
        'phone_verified_at' => null,
    ]);
    $this->actingAs($telegramNoPhone)->get('/')->assertOk();

    $this->actingAs(rootAuthUser())->get('/')->assertOk();
});

test('signed-in users hitting login go to root, not dashboard', function () {
    $user = rootAuthUser();

    $this->actingAs($user)->get('/login')->assertRedirect('/');
});

test('guest sidebar pages go to the telegram login page', function (string $path) {
    $user = rootAuthUser();

    $this->get($path)->assertRedirect('/login');

    // Telegram sign-in returns to the intended page. That return
    // is covered by TelegramAuthTest. Once signed in, the page
    // itself opens.
    $this->actingAs($user)->get($path)->assertOk();
})->with([
    'post create' => '/products/create',
    'watchlist' => '/user/watchlist',
    'sales insights' => '/user/sales-insights',
]);

test('telegram user without phone is gated to complete profile, root stays open', function () {
    $user = rootAuthUser([
        'telegram_id' => '987654321',
        'email' => null,
        'phone_number' => null,
        'email_verified_at' => null,
        'phone_verified_at' => null,
    ]);

    $this->actingAs($user)->get('/')->assertOk();
    $this->actingAs($user)->get('/products/create')
        ->assertRedirect(route('profile.complete'));
    $this->actingAs($user)->get('/user/watchlist')
        ->assertRedirect(route('profile.complete'));
});

test('complete profile finish returns to intended page, skip link targets root', function () {
    $user = rootAuthUser(['name' => null, 'phone_verified_at' => null]);

    $this->withSession(['url.intended' => url('/products/create')])
        ->actingAs($user)
        ->post('/complete-profile', [
            'name' => 'Abebe Kebede',
            'email' => $user->email,
            'phone_number' => '+2519'.random_int(10000000, 99999999),
        ])
        ->assertRedirect(url('/products/create'));

    expect(route('home', absolute: false))->toBe('/');
});

test('logout lands on root and root stays browsable as guest', function () {
    $user = rootAuthUser();

    $this->actingAs($user)->post('/logout')->assertRedirect('/');
    $this->assertGuest();
    $this->get('/')->assertOk();
});

test('login page offers telegram only, no email or password form', function () {
    $this->withoutVite();

    $this->get('/login')->assertOk()
        ->assertInertia(fn ($page) => $page->component('auth/login'));

    // Issue #76: guard the copy so an email form cannot creep back.
    $source = file_get_contents(resource_path('js/pages/auth/login.tsx'));
    expect($source)
        ->toContain('Continue with Telegram')
        ->not->toContain('type="email"')
        ->not->toContain('type="password"')
        ->not->toContain('Forgot password');
});

