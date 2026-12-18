<?php

use App\Models\Category;
use App\Models\Product;
use App\Models\Subcategory;
use App\Models\User;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;

function postFixture(array $userAttrs = []): array
{
    Storage::fake('public');
    $user = User::factory()->create(array_merge([
        'name' => 'Seller One',
        'phone_number' => '+2519'.random_int(10000000, 99999999),
    ], $userAttrs));
    $user->forceFill(['email_verified_at' => now(), 'phone_verified_at' => now()])->save();
    $user->assignRole(\Spatie\Permission\Models\Role::firstOrCreate(['name' => 'user']));

    $cat = Category::create(['name' => 'Electronics', 'slug' => 'electronics-'.uniqid(), 'is_active' => true, 'position' => 1]);
    $sub = Subcategory::create(['category_id' => $cat->id, 'name' => 'Phones', 'slug' => 'phones-'.uniqid()]);

    return compact('user', 'cat', 'sub');
}

function postPayload($sub, array $overrides = []): array
{
    return array_merge([
        'title' => 'Samsung Galaxy A54 128GB',
        'subcategory_id' => $sub->id,
        'brand' => 'Samsung',
        'price' => 25000,
        'negotiable' => 1,
        'description' => 'Used one year, no defects.',
        'condition' => 'used',
        'location' => 'Addis Ababa',
        'images' => [UploadedFile::fake()->image('a.webp'), UploadedFile::fake()->image('b.webp')],
    ], $overrides);
}

test('posting saves negotiable and redirects to success screen', function () {
    $f = postFixture();

    $response = $this->actingAs($f['user'])->post('/products', postPayload($f['sub']));

    $product = Product::where('title', 'Samsung Galaxy A54 128GB')->firstOrFail();
    $response->assertRedirect(route('products.posted', $product));
    expect($product->negotiable)->toBeTrue()
        ->and($product->images()->count())->toBe(2)
        ->and($product->images()->first()->is_primary)->toBeTrue();

    $this->withoutVite();
    $this->actingAs($f['user'])->get(route('products.posted', $product))->assertOk();
});

test('posting rejects more than six photos', function () {
    $f = postFixture();
    $images = collect(range(1, 7))->map(fn ($i) => UploadedFile::fake()->image("p{$i}.jpg"))->all();

    $this->actingAs($f['user'])
        ->post('/products', postPayload($f['sub'], ['images' => $images]))
        ->assertSessionHasErrors('images');

    expect(Product::count())->toBe(0);
});

test('posting rejects zero photos and oversized image', function () {
    $f = postFixture();

    $this->actingAs($f['user'])
        ->post('/products', postPayload($f['sub'], ['images' => []]))
        ->assertSessionHasErrors('images');

    $this->actingAs($f['user'])
        ->post('/products', postPayload($f['sub'], [
            'images' => [UploadedFile::fake()->image('big.jpg')->size(5000)],
        ]))
        ->assertSessionHasErrors('images.0');
});

test('brand and description are optional when posting', function () {
    $f = postFixture();

    $this->actingAs($f['user'])
        ->post('/products', postPayload($f['sub'], ['brand' => '', 'description' => '', 'negotiable' => 0]))
        ->assertRedirect();

    $product = Product::firstOrFail();
    expect($product->brand)->toBeNull()
        ->and($product->negotiable)->toBeFalse();
});

test('create page opens before profile complete, gate blocks publish', function () {
    $f = postFixture(['name' => null, 'phone_number' => null]);

    $this->actingAs($f['user'])->get('/products/create')->assertOk();

    $this->actingAs($f['user'])
        ->post('/products', postPayload($f['sub']))
        ->assertRedirect(route('profile.complete'));

    expect(Product::count())->toBe(0);
});

test('api create listing multipart with negotiable', function () {
    $f = postFixture();
    $token = $f['user']->createToken('test')->plainTextToken;

    $this->withToken($token)
        ->post('/api/v1/products', postPayload($f['sub']))
        ->assertCreated()
        ->assertJsonPath('data.negotiable', true)
        ->assertJsonPath('data.title', 'Samsung Galaxy A54 128GB');

    expect(Product::count())->toBe(1);
});

test('api create rejects more than six photos with 422', function () {
    $f = postFixture();
    $token = $f['user']->createToken('test')->plainTextToken;
    $images = collect(range(1, 7))->map(fn ($i) => UploadedFile::fake()->image("p{$i}.jpg"))->all();

    $this->withToken($token)->withHeaders(['Accept' => 'application/json'])
        ->post('/api/v1/products', postPayload($f['sub'], ['images' => $images]))
        ->assertUnprocessable()
        ->assertJsonValidationErrors('images');
});

test('api create blocked when name or phone missing', function () {
    $f = postFixture(['name' => null, 'phone_number' => null]);
    $token = $f['user']->createToken('test')->plainTextToken;

    $this->withToken($token)
        ->post('/api/v1/products', postPayload($f['sub']))
        ->assertUnprocessable()
        ->assertJsonPath('code', 'profile_incomplete');
});

test('api update reorders photos and first becomes cover', function () {
    $f = postFixture();
    $token = $f['user']->createToken('test')->plainTextToken;

    $this->withToken($token)->post('/api/v1/products', postPayload($f['sub']))->assertCreated();
    $product = Product::firstOrFail();
    [$first, $second] = $product->images()->orderBy('position')->get();

    $this->withToken($token)
        ->post('/api/v1/products/'.$product->id, postPayload($f['sub'], [
            'title' => 'Samsung Galaxy A54 updated',
            'negotiable' => 0,
            'images' => [],
            'image_order' => ["existing:{$second->id}", "existing:{$first->id}"],
        ]))
        ->assertOk()
        ->assertJsonPath('data.negotiable', false);

    $ordered = $product->images()->orderBy('position')->get();
    expect($ordered[0]->id)->toBe($second->id)
        ->and($ordered[0]->is_primary)->toBeTrue()
        ->and($product->fresh()->title)->toBe('Samsung Galaxy A54 updated');
});

test('api update of another sellers listing is forbidden', function () {
    $f = postFixture();
    $other = postFixture();
    $product = Product::factory()->create([
        'user_id' => $other['user']->id,
        'subcategory_id' => $f['sub']->id,
        'category_id' => $f['cat']->id,
    ]);
    $token = $f['user']->createToken('test')->plainTextToken;

    $this->withToken($token)
        ->post('/api/v1/products/'.$product->id, postPayload($f['sub'], ['images' => []]))
        ->assertForbidden();
});

test('detail payload exposes negotiable', function () {
    $f = postFixture();
    $product = Product::factory()->create([
        'user_id' => $f['user']->id,
        'subcategory_id' => $f['sub']->id,
        'category_id' => $f['cat']->id,
        'negotiable' => true,
        'is_active' => true,
    ]);

    $this->getJson('/api/v1/products/'.$product->slug)
        ->assertOk()
        ->assertJsonPath('data.negotiable', true);
});
