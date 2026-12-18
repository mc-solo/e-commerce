<?php

use App\Models\Category;
use App\Models\Product;
use App\Models\Subcategory;
use App\Models\ProductImage;
use App\Support\SeedProductImage;
use Database\Seeders\ProductSeeder;
use Illuminate\Support\Facades\Storage;

beforeEach(function () {
    Storage::fake('public');
    config(['filesystems.image_disk' => 'public']);
    $category = Category::create(['name' => 'Electronics', 'slug' => 'electronics', 'is_active' => true, 'position' => 1]);
    Subcategory::create(['category_id' => $category->id, 'name' => 'Audio', 'slug' => 'audio']);
});

test('seed image is generated once per title with a thumb', function () {
    $values = SeedProductImage::ensureForTitle('Wireless Bluetooth Headphones');

    expect($values['path'])->toBe('products/seed/wireless-bluetooth-headphones-photo.jpg')
        ->and($values['thumb_path'])->toBe('products/seed/wireless-bluetooth-headphones-photo-thumb.jpg')
        ->and($values['medium_path'])->toBe($values['path']);

    Storage::disk('public')->assertExists($values['path']);
    Storage::disk('public')->assertExists($values['thumb_path']);

    $size = getimagesizefromstring(Storage::disk('public')->get($values['path']));
    expect($size[0])->toBe(800)->and($size[1])->toBe(800);

    $thumbSize = getimagesizefromstring(Storage::disk('public')->get($values['thumb_path']));
    expect($thumbSize[0])->toBe(400)->and($thumbSize[1])->toBe(400);
});

test('factory product images point at existing seed files', function () {
    $product = Product::factory()->create(['title' => 'Mountain Bike']);

    expect($product->images)->toHaveCount(3);
    foreach ($product->images as $image) {
        expect($image->path)->toBe('products/seed/mountain-bike.jpg');
        Storage::disk('public')->assertExists($image->path);
        Storage::disk('public')->assertExists($image->thumb_path);
    }
});

test('product seeder repairs broken image rows without duplicating products', function () {
    $product = Product::factory()->create(['title' => 'Digital SLR Camera']);
    ProductImage::query()->update([
        'path' => 'products/PRXatXHBohGQHPqhowrXrnOvuqDJEsAxBnlj7PZI.jpg',
        'thumb_path' => null,
        'medium_path' => null,
    ]);
    $productCount = Product::count();

    (new ProductSeeder)->run();

    expect(Product::count())->toBe($productCount);
    foreach ($product->fresh()->images as $image) {
        expect($image->path)->toBe('products/seed/digital-slr-camera.jpg');
        Storage::disk('public')->assertExists($image->path);
        Storage::disk('public')->assertExists($image->thumb_path);
    }
});
