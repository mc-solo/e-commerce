<?php

use App\Models\Category;
use App\Models\Product;
use App\Models\Subcategory;
use App\Models\User;

beforeEach(function () {
    config(['scout.driver' => 'database']);
});

test('suggestions returns suggestions products and categories', function () {
    $user = User::factory()->create();
    $category = Category::create(['name' => 'Electronics', 'slug' => 'electronics', 'is_active' => true, 'position' => 1]);
    $subcategory = Subcategory::create(['category_id' => $category->id, 'name' => 'Audio', 'slug' => 'audio']);
    Product::factory()->create([
        'user_id' => $user->id,
        'category_id' => $category->id,
        'subcategory_id' => $subcategory->id,
        'title' => 'Wireless Headphones Pro',
        'brand' => 'AudioMaster',
        'price' => 2999,
        'is_active' => true,
    ]);

    $this->getJson('/api/v1/search/suggestions?q=head')
        ->assertOk()
        ->assertJsonStructure([
            'suggestions',
            'products' => [['id', 'title', 'brand', 'price', 'thumb_url', 'category']],
            'categories',
        ])
        ->assertJsonPath('products.0.title', 'Wireless Headphones Pro')
        ->assertJsonPath('products.0.category', 'Electronics');

    $this->getJson('/api/v1/search/suggestions?q=elect')
        ->assertOk()
        ->assertJsonPath('categories.0.name', 'Electronics');
});

test('suggestions requires at least two characters', function () {
    $this->getJson('/api/v1/search/suggestions?q=h')->assertUnprocessable();
    $this->getJson('/api/v1/search/suggestions')->assertUnprocessable();
});

test('suggestions excludes inactive products', function () {
    $user = User::factory()->create();
    $category = Category::create(['name' => 'Electronics', 'slug' => 'electronics', 'is_active' => true, 'position' => 1]);
    $subcategory = Subcategory::create(['category_id' => $category->id, 'name' => 'Audio', 'slug' => 'audio']);
    Product::factory()->create([
        'user_id' => $user->id,
        'subcategory_id' => $subcategory->id,
        'title' => 'Hidden Headphones',
        'is_active' => false,
    ]);

    $this->getJson('/api/v1/search/suggestions?q=head')
        ->assertOk()
        ->assertJsonCount(0, 'products');
});
