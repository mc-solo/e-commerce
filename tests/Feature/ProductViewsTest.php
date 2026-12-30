<?php

use App\Models\Category;
use App\Models\Product;
use App\Models\Subcategory;
use App\Models\User;

function viewsTestProduct(array $attributes = []): Product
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

test('guest opening web detail increments seen count and renders the fresh total', function () {
    $product = viewsTestProduct();
    expect($product->fresh()->views_count)->toBe(0);

    $this->get($product->url)
        ->assertOk()
        ->assertInertia(fn ($page) => $page
            ->component('Products/ProductDetails')
            ->where('product.views_count', 1)
            ->where('product.days_remaining', $product->days_remaining)
            ->has('product.posted_ago'));

    expect($product->fresh()->views_count)->toBe(1);

    // A second open counts again: every open increases the count.
    $this->get($product->url)
        ->assertOk()
        ->assertInertia(fn ($page) => $page->where('product.views_count', 2));
    expect($product->fresh()->views_count)->toBe(2);
});

test('owner opening web detail also counts', function () {
    $product = viewsTestProduct();

    $this->actingAs($product->user)->get($product->url)->assertOk();

    expect($product->fresh()->views_count)->toBe(1);
});

test('api detail increments and returns the fresh views_count for guests', function () {
    $product = viewsTestProduct();

    $this->getJson('/api/v1/products/'.$product->slug)
        ->assertOk()
        ->assertJsonPath('data.views_count', 1)
        ->assertJsonPath('data.subcategory.name', 'Audio');

    $this->getJson('/api/v1/products/'.$product->slug)
        ->assertOk()
        ->assertJsonPath('data.views_count', 2);

    expect($product->fresh()->views_count)->toBe(2);
});

test('list search suggestions facets and watchlist do not increment', function () {
    $product = viewsTestProduct();
    $product->recordView();
    expect($product->fresh()->views_count)->toBe(1);

    $this->getJson('/api/v1/products')
        ->assertOk()
        ->assertJsonPath('data.0.views_count', 1);
    $this->getJson('/api/v1/products?q=Headphones')->assertOk();
    $this->getJson('/api/v1/search/suggestions?q=Head')->assertOk();
    $this->getJson('/api/v1/products/facets')->assertOk();
    $this->get('/')->assertOk();

    $viewer = User::factory()->create();
    $viewer->watchlistProducts()->attach($product->id);
    $this->actingAs($viewer, 'sanctum')->getJson('/api/v1/watchlist')
        ->assertOk()
        ->assertJsonPath('data.0.views_count', 1);

    expect($product->fresh()->views_count)->toBe(1);
});

test('expired and deleted detail do not increment on web or api', function () {
    $expired = viewsTestProduct(['expires_at' => now()->subDay()]);
    $this->get($expired->url)->assertStatus(410);
    $this->getJson('/api/v1/products/'.$expired->slug)->assertStatus(410);
    expect($expired->fresh()->views_count)->toBe(0);

    $deleted = viewsTestProduct();
    $url = $deleted->url;
    $slug = $deleted->slug;
    $deleted->delete();
    $this->get($url)->assertStatus(410);
    $this->getJson('/api/v1/products/'.$slug)->assertStatus(410);
    expect(Product::withTrashed()->find($deleted->id)->views_count)->toBe(0);
});

test('slug redirect and action reload do not count as opens', function () {
    $product = viewsTestProduct();

    // Legacy numeric URL 301s to the canonical slug; only the
    // canonical load that follows counts.
    $this->get('/products/'.$product->id)->assertStatus(301);
    expect($product->fresh()->views_count)->toBe(0);

    // Reload after an action on the page (watchlist star, report,
    // mark sold) arrives with a flash message, not a new open.
    $this->withSession(['success' => 'Saved to watchlist.'])
        ->get($product->url)
        ->assertOk()
        ->assertInertia(fn ($page) => $page->where('product.views_count', 0));
    expect($product->fresh()->views_count)->toBe(0);
});
