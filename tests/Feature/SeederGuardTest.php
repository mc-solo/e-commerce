<?php

use App\Models\Category;
use App\Models\Product;
use App\Models\User;
use Database\Seeders\DatabaseSeeder;
use Database\Seeders\ProductSeeder;
use Database\Seeders\RoleSeeder;
use Database\Seeders\UserSeeder;
use Spatie\Permission\Models\Role;

afterEach(function () {
    // Tests below flip the environment to production; restore it so
    // RefreshDatabase in the next test does not ask for confirmation.
    app()->detectEnvironment(fn () => 'testing');
});

test('production seeding creates roles and categories only', function () {
    app()->detectEnvironment(fn () => 'production');
    config(['app.seed_dev_data' => false]);

    $this->artisan('db:seed', ['--class' => DatabaseSeeder::class, '--force' => true])->assertExitCode(0);

    expect(Role::count())->toBe(3)
        ->and(Category::count())->toBeGreaterThan(0)
        ->and(User::where('email', 'like', '%@etcom.test')->count())->toBe(0)
        ->and(User::count())->toBe(0)
        ->and(Product::count())->toBe(0);
});

test('dev seeders refuse to run directly in production', function () {
    app()->detectEnvironment(fn () => 'production');
    config(['app.seed_dev_data' => false]);

    $this->artisan('db:seed', ['--class' => RoleSeeder::class, '--force' => true])->assertExitCode(0);
    $this->artisan('db:seed', ['--class' => UserSeeder::class, '--force' => true])->assertExitCode(0);
    $this->artisan('db:seed', ['--class' => ProductSeeder::class, '--force' => true])->assertExitCode(0);

    expect(User::count())->toBe(0)
        ->and(Product::count())->toBe(0);
});

test('dev accounts still seed in testing', function () {
    $this->artisan('db:seed', ['--class' => RoleSeeder::class, '--force' => true])->assertExitCode(0);
    $this->artisan('db:seed', ['--class' => UserSeeder::class, '--force' => true])->assertExitCode(0);

    expect(User::where('email', 'admin@etcom.test')->exists())->toBeTrue()
        ->and(User::where('email', 'user@etcom.test')->exists())->toBeTrue();
});

test('SEED_DEV_DATA opt-in allows dev accounts outside local and testing', function () {
    app()->detectEnvironment(fn () => 'production');
    config(['app.seed_dev_data' => true]);

    $this->artisan('db:seed', ['--class' => RoleSeeder::class, '--force' => true])->assertExitCode(0);
    $this->artisan('db:seed', ['--class' => UserSeeder::class, '--force' => true])->assertExitCode(0);

    expect(User::where('email', 'admin@etcom.test')->exists())->toBeTrue();
});

test('roles and categories seed twice without duplicates', function () {
    app()->detectEnvironment(fn () => 'production');
    config(['app.seed_dev_data' => false]);

    $this->artisan('db:seed', ['--class' => DatabaseSeeder::class, '--force' => true])->assertExitCode(0);
    $categories = Category::count();
    $this->artisan('db:seed', ['--class' => DatabaseSeeder::class, '--force' => true])->assertExitCode(0);

    expect(Role::count())->toBe(3)
        ->and(Category::count())->toBe($categories);
});
