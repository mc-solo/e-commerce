<?php

use App\Models\Category;
use App\Models\Product;
use App\Models\Subcategory;
use App\Models\User;
use App\Support\SeedProductImage;

function slugTestProduct(array $attributes = []): Product
{
    $user = User::factory()->create(['phone_number' => '+2519'.random_int(10000000, 99999999)]);
    $category = Category::create(['name' => 'Electronics', 'slug' => 'electronics-'.uniqid(), 'is_active' => true, 'position' => 1]);
    $subcategory = Subcategory::create(['category_id' => $category->id, 'name' => 'Audio', 'slug' => 'audio-'.uniqid()]);

    return Product::factory()->create(array_merge([
        'user_id' => $user->id,
        'category_id' => $category->id,
        'subcategory_id' => $subcategory->id,
        'title' => 'Wireless Bluetooth Headphones',
        'is_active' => true,
    ], $attributes));
}

test('products get unique slug and public id on create', function () {
    $a = slugTestProduct();
    $b = slugTestProduct();

    expect($a->public_id)->toHaveLength(8)
        ->and($a->slug)->toStartWith('wireless-bluetooth-headphones-')
        ->and($a->slug)->toEndWith($a->public_id)
        ->and($a->public_id)->not->toBe($b->public_id)
        ->and($a->slug)->not->toBe($b->slug)
        ->and($a->url)->toBe('/products/'.$a->slug);
});

test('guest can view product detail by canonical slug', function () {
    $product = slugTestProduct();

    $this->get($product->url)
        ->assertOk()
        ->assertInertia(fn ($page) => $page
            ->component('Products/ProductDetails')
            ->where('product.slug', $product->slug)
            ->where('product.seller.phone_number', $product->user->phone_number));
});

test('legacy numeric id redirects 301 to canonical slug', function () {
    $product = slugTestProduct();

    $this->get('/products/'.$product->id)
        ->assertStatus(301)
        ->assertRedirect($product->url);
});

test('wrong slug with correct public id redirects to canonical', function () {
    $product = slugTestProduct();

    $this->get('/products/totally-wrong-title-'.$product->public_id)
        ->assertStatus(301)
        ->assertRedirect($product->url);
});

test('deleted listing answers 410 gone on web and api', function () {
    $product = slugTestProduct();
    $url = $product->url;
    $product->delete();

    $this->get($url)
        ->assertStatus(410)
        ->assertInertia(fn ($page) => $page->component('Products/Gone'));

    $this->getJson('/api/v1/products/'.$product->slug)
        ->assertStatus(410)
        ->assertJsonPath('public_id', $product->public_id);
});

test('inactive listing answers 410', function () {
    $product = slugTestProduct(['is_active' => false]);

    $this->get($product->url)->assertStatus(410);
    $this->getJson('/api/v1/products/'.$product->public_id)->assertStatus(410);
});

test('api detail accepts slug public id and numeric and exposes url', function () {
    $product = slugTestProduct();

    foreach ([$product->slug, $product->public_id, (string) $product->id] as $key) {
        $this->getJson('/api/v1/products/'.$key)
            ->assertOk()
            ->assertJsonPath('data.slug', $product->slug)
            ->assertJsonPath('data.public_id', $product->public_id)
            ->assertJsonPath('data.url', $product->url);
    }
});

test('headphones seed image uses the real photo variants', function () {
    $values = SeedProductImage::ensureForTitle('Wireless Bluetooth Headphones');

    expect($values['path'])->toEndWith('wireless-bluetooth-headphones-photo.jpg')
        ->and($values['thumb_path'])->toEndWith('wireless-bluetooth-headphones-photo-thumb.jpg');
});
