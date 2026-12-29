<?php

use App\Mail\OtpCodeMail;
use App\Models\Category;
use App\Models\Product;
use App\Models\Subcategory;
use App\Models\User;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Mail;

test('api me requires a token and logout revokes it', function () {
    $this->getJson('/api/v1/auth/me')->assertUnauthorized()
        ->assertJsonPath('message', 'Unauthenticated.');

    $user = User::factory()->create();
    $token = $user->createToken('api')->plainTextToken;

    $this->withToken($token)->getJson('/api/v1/auth/me')
        ->assertOk()->assertJsonPath('data.email', $user->email);

    $this->withToken($token)->postJson('/api/v1/auth/logout')->assertOk();

    // Fresh request without the revoked token in the guard cache.
    $this->app['auth']->forgetGuards();
    $this->withToken($token)->getJson('/api/v1/auth/me')->assertUnauthorized();
});

test('api otp email flow verifies the user', function () {
    Mail::fake();
    $user = User::factory()->unverified()->create(['phone_verified_at' => null]);
    $token = $user->createToken('api')->plainTextToken;

    $this->withToken($token)
        ->postJson('/api/v1/auth/otp/send', ['channel' => 'email'])
        ->assertOk()->assertJsonPath('data.channel', 'email');

    $sentCode = null;
    Mail::assertSent(OtpCodeMail::class, function (OtpCodeMail $mail) use (&$sentCode) {
        $sentCode = $mail->code;

        return true;
    });

    $this->withToken($token)
        ->postJson('/api/v1/auth/otp/verify', ['code' => '000000'])
        ->assertUnprocessable()->assertJsonValidationErrors('code');

    $this->withToken($token)
        ->postJson('/api/v1/auth/otp/verify', ['code' => $sentCode])
        ->assertOk()
        ->assertJsonPath('data.channel', 'email')
        ->assertJsonPath('data.user.is_verified', true);
});

test('api otp send rejects non-email channels', function () {
    $user = User::factory()->unverified()->create(['phone_verified_at' => null]);
    $token = $user->createToken('api')->plainTextToken;

    $this->withToken($token)
        ->postJson('/api/v1/auth/otp/send', ['channel' => 'phone'])
        ->assertUnprocessable()
        ->assertJsonValidationErrors('channel');
});

test('api products list supports search, category filter and pagination meta', function () {
    $category = Category::create(['name' => 'Electronics', 'slug' => 'electronics']);
    $subcategory = Subcategory::create([
        'category_id' => $category->id, 'name' => 'Phones', 'slug' => 'phones',
    ]);
    $seller = User::factory()->create();
    Product::create([
        'user_id' => $seller->id, 'subcategory_id' => $subcategory->id,
        'title' => 'Samsung Galaxy Phone', 'brand' => 'Samsung',
        'price' => 15000, 'description' => 'Good phone', 'location' => 'Addis Ababa',
    ]);
    Product::create([
        'user_id' => $seller->id, 'subcategory_id' => $subcategory->id,
        'title' => 'Wooden Chair', 'brand' => 'Local',
        'price' => 2000, 'description' => 'Chair', 'location' => 'Adama',
    ]);

    $this->getJson('/api/v1/products')
        ->assertOk()
        ->assertJsonCount(2, 'data')
        ->assertJsonPath('meta.total', 2);

    $this->getJson('/api/v1/products?q=Samsung')
        ->assertOk()
        ->assertJsonCount(1, 'data')
        ->assertJsonPath('data.0.title', 'Samsung Galaxy Phone')
        ->assertJsonPath('data.0.currency', 'ETB');

    $this->getJson("/api/v1/products?category_id={$category->id}")
        ->assertOk()->assertJsonCount(2, 'data');

    $this->getJson('/api/v1/products?category_id=99999')
        ->assertOk()->assertJsonCount(0, 'data');
});

test('api product detail and categories are public', function () {
    $category = Category::create(['name' => 'Electronics', 'slug' => 'electronics']);
    $subcategory = Subcategory::create([
        'category_id' => $category->id, 'name' => 'Phones', 'slug' => 'phones',
    ]);
    $product = Product::create([
        'user_id' => User::factory()->create()->id,
        'subcategory_id' => $subcategory->id,
        'title' => 'Samsung Galaxy Phone', 'brand' => 'Samsung',
        'price' => 15000, 'description' => 'Good phone', 'location' => 'Addis Ababa',
    ]);

    $this->getJson("/api/v1/products/{$product->id}")
        ->assertOk()
        ->assertJsonPath('data.title', 'Samsung Galaxy Phone')
        ->assertJsonPath('data.category.name', 'Electronics')
        ->assertJsonStructure(['data' => ['seller', 'images']]);

    $this->getJson('/api/v1/products/99999')->assertNotFound();

    $this->getJson('/api/v1/categories')
        ->assertOk()
        ->assertJsonPath('data.0.name', 'Electronics')
        ->assertJsonPath('data.0.subcategories.0.name', 'Phones');
});
