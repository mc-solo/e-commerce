<?php

use App\Models\Category;
use App\Models\Product;
use App\Models\Subcategory;
use App\Models\User;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;

function filterFixture(): array
{
    $user = User::factory()->create(['phone_number' => '+2519'.random_int(10000000, 99999999)]);
    $electronics = Category::create(['name' => 'Electronics', 'slug' => 'electronics-'.uniqid(), 'is_active' => true, 'position' => 1]);
    $phones = Subcategory::create(['category_id' => $electronics->id, 'name' => 'Phones', 'slug' => 'phones-'.uniqid()]);
    $tablets = Subcategory::create(['category_id' => $electronics->id, 'name' => 'Tablets', 'slug' => 'tablets-'.uniqid()]);
    $fashion = Category::create(['name' => 'Fashion', 'slug' => 'fashion-'.uniqid(), 'is_active' => true, 'position' => 2]);
    $shoes = Subcategory::create(['category_id' => $fashion->id, 'name' => 'Shoes', 'slug' => 'shoes-'.uniqid()]);

    $make = fn (array $attrs) => Product::factory()->create(array_merge([
        'user_id' => $user->id,
        'is_active' => true,
        'location' => 'Addis Ababa',
    ], $attrs));

    $phone = $make(['title' => 'Galaxy Phone', 'category_id' => $electronics->id, 'subcategory_id' => $phones->id, 'price' => 5000]);
    $tablet = $make(['title' => 'Galaxy Tablet', 'category_id' => $electronics->id, 'subcategory_id' => $tablets->id, 'price' => 15000, 'location' => 'Hawassa']);
    $shoe = $make(['title' => 'Running Shoes', 'category_id' => $fashion->id, 'subcategory_id' => $shoes->id, 'price' => 2000]);

    return compact('user', 'electronics', 'phones', 'tablets', 'fashion', 'shoes', 'phone', 'tablet', 'shoe');
}

function apiTitles($response): array
{
    return collect($response->json('data'))->pluck('title')->all();
}

test('category filter returns products across all its subcategories', function () {
    $f = filterFixture();

    $response = $this->getJson('/api/v1/products?category_id='.$f['electronics']->id)->assertOk();

    expect(apiTitles($response))->toContain('Galaxy Phone', 'Galaxy Tablet')
        ->not->toContain('Running Shoes');
});

test('subcategory filter narrows within the category', function () {
    $f = filterFixture();

    $response = $this->getJson('/api/v1/products?category_id='.$f['electronics']->id.'&subcategory_id='.$f['phones']->id)->assertOk();

    expect(apiTitles($response))->toBe(['Galaxy Phone']);
});

test('api filters by price and location, condition param is ignored', function () {
    filterFixture();

    expect(apiTitles($this->getJson('/api/v1/products?min_price=4000&max_price=10000')->assertOk()))->toBe(['Galaxy Phone']);
    expect(apiTitles($this->getJson('/api/v1/products?location=Hawassa')->assertOk()))->toBe(['Galaxy Tablet']);
    // Issue #88: condition was removed. An old client still sending
    // it gets the unfiltered list, never an error.
    expect(apiTitles($this->getJson('/api/v1/products?condition=used')->assertOk()))
        ->toContain('Galaxy Phone', 'Galaxy Tablet', 'Running Shoes');
});

test('api sorts by price both ways', function () {
    filterFixture();

    expect(apiTitles($this->getJson('/api/v1/products?sort=price_asc')->assertOk()))
        ->toBe(['Running Shoes', 'Galaxy Phone', 'Galaxy Tablet']);
    expect(apiTitles($this->getJson('/api/v1/products?sort=price_desc')->assertOk()))
        ->toBe(['Galaxy Tablet', 'Galaxy Phone', 'Running Shoes']);
});

test('api rejects invalid sort with 422 and ignores condition', function () {
    filterFixture();

    $this->getJson('/api/v1/products?sort=cheapest')->assertStatus(422);
    $this->getJson('/api/v1/products?condition=broken')->assertOk();
});

test('web home filters and invalid values are dropped not fatal', function () {
    $f = filterFixture();

    $this->get('/?category_id='.$f['electronics']->id)
        ->assertOk()
        ->assertInertia(fn ($page) => $page->component('home')
            ->where('pagination.total', 2)
            ->where('filters.category_id', $f['electronics']->id)
            ->missing('filters.condition')
            ->has('facets.locations')
            ->has('facets.categories')
            ->missing('facets.conditions'));

    $this->get('/?sort=cheapest&condition=broken')->assertOk();
});

test('search combines with filters', function () {
    $f = filterFixture();

    $response = $this->getJson('/api/v1/products?q=Galaxy&location=Hawassa')->assertOk();
    expect(apiTitles($response))->toBe(['Galaxy Tablet']);

    $response = $this->getJson('/api/v1/products?q=Galaxy&category_id='.$f['fashion']->id)->assertOk();
    expect(apiTitles($response))->toBe([]);
});

test('facets endpoint returns locations and category counts', function () {
    $f = filterFixture();

    $response = $this->getJson('/api/v1/products/facets')->assertOk();

    expect($response->json('data.locations'))->toContain('Addis Ababa', 'Hawassa')
        ->and(collect($response->json('data.categories'))->firstWhere('id', $f['electronics']->id)['products_count'])->toBe(2)
        ->and($response->json('data'))->not->toHaveKey('conditions');
});

test('condition sent by an old client is ignored when posting a listing', function () {
    Storage::fake('public');
    $f = filterFixture();
    $f['user']->forceFill(['email_verified_at' => now(), 'phone_verified_at' => now(), 'name' => 'Seller'])->save();
    $f['user']->assignRole(\Spatie\Permission\Models\Role::firstOrCreate(['name' => 'user']));

    $this->actingAs($f['user'])->post('/products', [
        'title' => 'Used Laptop',
        'subcategory_id' => $f['phones']->id,
        'brand' => 'HP',
        'price' => 30000,
        'description' => 'Works well',
        'condition' => 'used',
        'location' => 'Addis Ababa',
        'images' => [UploadedFile::fake()->image('laptop.jpg')],
    ])->assertRedirect();

    expect(Product::where('title', 'Used Laptop')->value('condition'))->toBeNull();
});

test('detail and list caches invalidate after update', function () {
    $f = filterFixture();
    $phone = $f['phone'];

    $this->getJson('/api/v1/products/'.$phone->slug)->assertOk()->assertJsonPath('data.price', 5000);
    $this->getJson('/api/v1/products?max_price=6000')->assertOk();
    expect(apiTitles($this->getJson('/api/v1/products?max_price=6000')))->toContain('Galaxy Phone');

    $phone->update(['price' => 99000]);

    $this->getJson('/api/v1/products/'.$phone->slug)->assertOk()->assertJsonPath('data.price', 99000);
    expect(apiTitles($this->getJson('/api/v1/products?max_price=6000')))->not->toContain('Galaxy Phone');
});
