<?php

use App\Models\Category;
use App\Models\Product;
use App\Models\Subcategory;
use App\Models\User;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;

/**
 * Issue #85: one shared validation rule set for web and API v1,
 * plain-language messages identical to the web inline errors in
 * resources/js/lib/post-validation.ts.
 */

function validationFixture(): array
{
    Storage::fake('public');
    $user = User::factory()->create([
        'name' => 'Seller One',
        'phone_number' => '+2519'.random_int(10000000, 99999999),
    ]);
    $user->forceFill(['email_verified_at' => now(), 'phone_verified_at' => now()])->save();
    $user->assignRole(\Spatie\Permission\Models\Role::firstOrCreate(['name' => 'user']));

    $electronics = Category::create(['name' => 'Electronics', 'slug' => 'electronics-'.uniqid(), 'is_active' => true, 'position' => 1]);
    $phones = Subcategory::create(['category_id' => $electronics->id, 'name' => 'Phones', 'slug' => 'phones-'.uniqid()]);
    // Issue #97: Furniture & Appliances has no subcategories,
    // so its payloads send category_id only.
    $furniture = Category::create(['name' => 'Furniture & Appliances', 'slug' => 'furniture-'.uniqid(), 'is_active' => true, 'position' => 2]);
    $auto = Category::create(['name' => 'Automotives', 'slug' => 'auto-'.uniqid(), 'is_active' => true, 'position' => 3]);
    $cars = Subcategory::create(['category_id' => $auto->id, 'name' => 'Cars', 'slug' => 'cars-'.uniqid()]);

    return compact('user', 'electronics', 'phones', 'furniture', 'auto', 'cars');
}

function validationCategoryPayload($category, array $overrides = []): array
{
    return array_merge([
        'title' => 'Leather Sofa',
        'category_id' => $category->id,
        'price' => 25000,
        'description' => 'Used one year.',
        'location' => 'Addis Ababa',
        'images' => [UploadedFile::fake()->image('a.jpg')],
    ], $overrides);
}

function validationPayload($sub, array $overrides = []): array
{
    return array_merge([
        'title' => 'Samsung Galaxy A54',
        'subcategory_id' => $sub->id,
        'price' => 25000,
        'description' => 'Used one year.',
        'location' => 'Addis Ababa',
        'images' => [UploadedFile::fake()->image('a.jpg')],
    ], $overrides);
}

test('3 character title is accepted on web and api, 2 character title is rejected with the plain message', function () {
    $f = validationFixture();

    $this->actingAs($f['user'])
        ->post('/products', validationPayload($f['phones'], ['title' => 'TVs']))
        ->assertSessionHasNoErrors()
        ->assertRedirect();
    expect(Product::where('title', 'TVs')->exists())->toBeTrue();

    $token = $f['user']->createToken('api')->plainTextToken;
    $this->withToken($token)
        ->post('/api/v1/products', validationPayload($f['phones'], ['title' => 'TV']))
        ->assertUnprocessable()
        ->assertJsonValidationErrors(['title' => 'Title must be at least 3 characters.']);

    $this->actingAs($f['user'])
        ->post('/products', validationPayload($f['phones'], ['title' => 'TV']))
        ->assertSessionHasErrors(['title' => 'Title must be at least 3 characters.']);
});

test('submit with missing required fields returns every missed field at once on web and api', function () {
    $f = validationFixture();

    $this->actingAs($f['user'])
        ->post('/products', [])
        ->assertSessionHasErrors(['title', 'price', 'location', 'images']);

    $token = $f['user']->createToken('api')->plainTextToken;
    $response = $this->withToken($token)->postJson('/api/v1/products', [])->assertUnprocessable();
    expect(array_keys($response->json('errors')))
        ->toContain('title', 'price', 'location', 'images');
    expect($response->json('errors.title.0'))->toBe('Title is required.')
        ->and($response->json('errors.price.0'))->toBe('Price is required.')
        ->and($response->json('errors.location.0'))->toBe('Location is required. Choose where the item is.')
        ->and($response->json('errors.images.0'))->toBe('Add at least one photo.');
});

test('missing category is a plain field error, not a 500', function () {
    $f = validationFixture();
    $payload = validationPayload($f['phones']);
    unset($payload['subcategory_id']);

    $token = $f['user']->createToken('api')->plainTextToken;
    $this->withToken($token)->post('/api/v1/products', $payload)
        ->assertUnprocessable()
        ->assertJsonValidationErrors(['category_id' => 'Choose a category for this listing.']);
});

test('price must be numeric and inside the ETB range', function () {
    $f = validationFixture();
    $token = $f['user']->createToken('api')->plainTextToken;

    foreach ([
        ['abc', 'Enter a valid price in ETB, numbers only.'],
        [-5, 'Price cannot be less than ETB 0.'],
        [1000000000, 'Price must be ETB 999,999,999 or less.'],
        ['', 'Price is required.'],
    ] as [$price, $message]) {
        $this->withToken($token)
            ->post('/api/v1/products', validationPayload($f['phones'], ['price' => $price]))
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['price' => $message]);
    }

    $this->withToken($token)
        ->post('/api/v1/products', validationPayload($f['phones'], ['price' => 0]))
        ->assertCreated();
});

test('description length and photo type and size rules', function () {
    $f = validationFixture();
    $token = $f['user']->createToken('api')->plainTextToken;

    $this->withToken($token)
        ->post('/api/v1/products', validationPayload($f['phones'], ['description' => str_repeat('x', 5001)]))
        ->assertUnprocessable()
        ->assertJsonValidationErrors(['description' => 'Description must be 5000 characters or less.']);

    $this->withToken($token)
        ->post('/api/v1/products', validationPayload($f['phones'], [
            'images' => [UploadedFile::fake()->create('notes.txt', 10, 'text/plain')],
        ]))
        ->assertUnprocessable()
        ->assertJsonValidationErrors(['images.0' => 'Each photo must be an image file, for example JPG, PNG or WebP.']);

    $this->withToken($token)
        ->post('/api/v1/products', validationPayload($f['phones'], [
            'images' => [UploadedFile::fake()->image('big.jpg')->size(5000)],
        ]))
        ->assertUnprocessable()
        ->assertJsonValidationErrors(['images.0' => 'Each photo must be 4 MB or less. Try a smaller photo.']);

    $seven = collect(range(1, 7))->map(fn ($i) => UploadedFile::fake()->image("p{$i}.jpg"))->all();
    $this->withToken($token)
        ->post('/api/v1/products', validationPayload($f['phones'], ['images' => $seven]))
        ->assertUnprocessable()
        ->assertJsonValidationErrors(['images' => 'A listing can have at most 6 photos.']);
});

test('brand is electronics only and rejected elsewhere', function () {
    $f = validationFixture();
    $token = $f['user']->createToken('api')->plainTextToken;

    $this->withToken($token)
        ->post('/api/v1/products', validationPayload($f['phones'], ['brand' => 'Samsung']))
        ->assertCreated()
        ->assertJsonPath('data.brand', 'Samsung');

    $this->withToken($token)
        ->post('/api/v1/products', validationCategoryPayload($f['furniture'], ['brand' => 'Samsung']))
        ->assertUnprocessable()
        ->assertJsonValidationErrors(['brand' => 'Brand is only for Electronics listings.']);

    // Non-electronics need only title, description and price.
    $this->withToken($token)
        ->post('/api/v1/products', validationCategoryPayload($f['furniture']))
        ->assertCreated()
        ->assertJsonPath('data.brand', null);
});

test('fuel type is cars only, required there and rejected elsewhere', function () {
    $f = validationFixture();
    $token = $f['user']->createToken('api')->plainTextToken;

    $this->withToken($token)
        ->post('/api/v1/products', validationPayload($f['cars'], ['title' => 'Toyota Corolla']))
        ->assertUnprocessable()
        ->assertJsonValidationErrors(['fuel_type' => 'Choose the fuel type for a car listing.']);

    $this->withToken($token)
        ->post('/api/v1/products', validationPayload($f['cars'], ['title' => 'Toyota Corolla', 'fuel_type' => 'petrol']))
        ->assertCreated()
        ->assertJsonPath('data.fuel_type', 'petrol');

    $this->withToken($token)
        ->post('/api/v1/products', validationPayload($f['phones'], ['fuel_type' => 'petrol']))
        ->assertUnprocessable()
        ->assertJsonValidationErrors(['fuel_type' => 'Fuel type is only for car listings.']);

    $this->withToken($token)
        ->post('/api/v1/products', validationPayload($f['cars'], ['title' => 'Toyota Corolla', 'fuel_type' => 'gas']))
        ->assertUnprocessable()
        ->assertJsonValidationErrors(['fuel_type' => 'Choose a valid fuel type.']);
});

test('update uses the same rules and messages', function () {
    $f = validationFixture();
    $token = $f['user']->createToken('api')->plainTextToken;
    $this->withToken($token)->post('/api/v1/products', validationPayload($f['phones']))->assertCreated();
    $product = Product::firstOrFail();

    $this->withToken($token)
        ->post('/api/v1/products/'.$product->id, validationPayload($f['phones'], ['title' => 'TV', 'images' => []]))
        ->assertUnprocessable()
        ->assertJsonValidationErrors(['title' => 'Title must be at least 3 characters.']);

    $this->withToken($token)
        ->post('/api/v1/products/'.$product->id, validationCategoryPayload($f['furniture'], ['brand' => 'Samsung', 'images' => []]))
        ->assertUnprocessable()
        ->assertJsonValidationErrors(['brand' => 'Brand is only for Electronics listings.']);
});
