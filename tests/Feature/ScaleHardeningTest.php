<?php

use App\Jobs\ProcessProductImage;
use App\Models\Category;
use App\Models\Product;
use App\Models\ProductImage;
use App\Models\Subcategory;
use App\Models\User;
use App\Services\Otp\OtpException;
use App\Services\Otp\OtpService;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Storage;

function scaleCatalog(): array
{
    $category = Category::create(['name' => 'Electronics', 'slug' => 'electronics']);
    $subcategory = Subcategory::create([
        'category_id' => $category->id, 'name' => 'Phones', 'slug' => 'phones',
    ]);
    $seller = User::factory()->create();

    return [$category, $subcategory, $seller];
}

function scaleProduct($subcategory, $seller, string $title, array $extra = []): Product
{
    return Product::create(array_merge([
        'user_id' => $seller->id,
        'subcategory_id' => $subcategory->id,
        'title' => $title,
        'brand' => 'Samsung',
        'price' => 15000,
        'description' => 'Good condition',
        'location' => 'Addis Ababa',
    ], $extra));
}

test('product category_id is synced from subcategory and searchable array is complete', function () {
    [$category, $subcategory, $seller] = scaleCatalog();
    $product = scaleProduct($subcategory, $seller, 'Samsung Galaxy Phone');

    expect($product->fresh()->category_id)->toBe($category->id);

    $array = $product->fresh()->toSearchableArray();
    expect($array)->toHaveKeys([
        'id', 'title', 'brand', 'description', 'category_id',
        'subcategory_id', 'price', 'user_id', 'is_active', 'created_at',
    ])
        ->and($array['category_id'])->toBe($category->id)
        ->and($array['created_at'])->toBeInt()
        ->and($product->shouldBeSearchable())->toBeTrue();

    $inactive = scaleProduct($subcategory, $seller, 'Hidden Phone', ['is_active' => false]);
    expect($inactive->shouldBeSearchable())->toBeFalse();
});

test('scout database driver search works on web and api with filters', function () {
    config(['scout.driver' => 'database']);
    [$category, $subcategory, $seller] = scaleCatalog();
    scaleProduct($subcategory, $seller, 'Samsung Galaxy Phone');
    scaleProduct($subcategory, $seller, 'Wooden Chair', ['brand' => 'Local']);
    scaleProduct($subcategory, $seller, 'Samsung Hidden Phone', ['is_active' => false]);

    $this->getJson('/api/v1/products?q=Samsung')
        ->assertOk()
        ->assertJsonCount(1, 'data')
        ->assertJsonPath('data.0.title', 'Samsung Galaxy Phone');

    $this->getJson("/api/v1/products?q=Samsung&category_id={$category->id}")
        ->assertOk()->assertJsonCount(1, 'data');

    $this->getJson('/api/v1/products?q=Samsung&category_id=99999')
        ->assertOk()->assertJsonCount(0, 'data');

    $this->get('/home?q=Samsung')->assertOk();
});

test('product list cache is invalidated when a product is created', function () {
    [, $subcategory, $seller] = scaleCatalog();
    scaleProduct($subcategory, $seller, 'First Phone');

    $this->getJson('/api/v1/products')->assertOk()->assertJsonPath('meta.total', 1);

    scaleProduct($subcategory, $seller, 'Second Phone');

    $this->getJson('/api/v1/products')->assertOk()->assertJsonPath('meta.total', 2);
});

test('categories are cached and refreshed after a change', function () {
    [$category] = scaleCatalog();

    $this->getJson('/api/v1/categories')
        ->assertOk()->assertJsonCount(1, 'data');

    Category::create(['name' => 'Houses', 'slug' => 'houses']);

    $this->getJson('/api/v1/categories')
        ->assertOk()->assertJsonCount(2, 'data');
});

test('image pipeline creates webp variants with capped widths', function () {
    Storage::fake('public');
    config(['filesystems.image_disk' => 'public']);
    [, $subcategory, $seller] = scaleCatalog();
    $product = scaleProduct($subcategory, $seller, 'Camera Phone');

    // 2000x1000 JPEG generated with GD.
    $gd = imagecreatetruecolor(2000, 1000);
    imagefill($gd, 0, 0, imagecolorallocate($gd, 40, 120, 200));
    $tmp = tempnam(sys_get_temp_dir(), 'img').'.jpg';
    imagejpeg($gd, $tmp, 90);
    imagedestroy($gd);

    $path = Storage::disk('public')->putFile('products', new \Illuminate\Http\File($tmp));
    $image = $product->images()->create([
        'path' => $path, 'position' => 0, 'is_primary' => true,
    ]);

    (new ProcessProductImage($image->id))->handle();
    $image->refresh();

    expect($image->path)->toEndWith('.webp')
        ->and($image->thumb_path)->toEndWith('-thumb.webp')
        ->and($image->medium_path)->toEndWith('-medium.webp');

    foreach ([[$image->path, 1600], [$image->medium_path, 800], [$image->thumb_path, 400]] as [$variant, $maxWidth]) {
        Storage::disk('public')->assertExists($variant);
        $size = getimagesizefromstring(Storage::disk('public')->get($variant));
        expect($size[0])->toBeLessThanOrEqual($maxWidth)
            ->and($size['mime'])->toBe('image/webp');
    }

    // Original JPEG replaced, accessors point at variants.
    Storage::disk('public')->assertMissing($path);
    expect($image->thumb_url)->toContain('-thumb.webp')
        ->and($image->medium_url)->toContain('-medium.webp');

    @unlink($tmp);
});

test('image pipeline skips missing seeded files gracefully', function () {
    Storage::fake('public');
    config(['filesystems.image_disk' => 'public']);
    [, $subcategory, $seller] = scaleCatalog();
    $product = scaleProduct($subcategory, $seller, 'Seeded Phone');
    $image = $product->images()->create([
        'path' => 'products/missing-seed.jpg', 'position' => 0, 'is_primary' => true,
    ]);

    (new ProcessProductImage($image->id))->handle();

    expect($image->fresh()->thumb_path)->toBeNull()
        ->and($image->fresh()->thumb_url)->toContain('missing-seed.jpg');
});

test('api product images expose thumb medium and full urls', function () {
    [, $subcategory, $seller] = scaleCatalog();
    $product = scaleProduct($subcategory, $seller, 'Samsung Galaxy Phone');
    $product->images()->create([
        'path' => 'products/a.webp',
        'thumb_path' => 'products/a-thumb.webp',
        'medium_path' => 'products/a-medium.webp',
        'position' => 0,
        'is_primary' => true,
    ]);

    $this->getJson("/api/v1/products/{$product->id}")
        ->assertOk()
        ->assertJsonPath('data.images.0.thumb_url', fn ($url) => str_contains($url, 'a-thumb.webp'))
        ->assertJsonPath('data.images.0.medium_url', fn ($url) => str_contains($url, 'a-medium.webp'))
        ->assertJsonPath('data.images.0.url', fn ($url) => str_contains($url, 'a.webp'));
});

test('otp sends are capped per user per hour with 429', function () {
    Mail::fake();
    $user = User::factory()->unverified()->create(['phone_verified_at' => null]);
    $service = app(OtpService::class);

    for ($i = 0; $i < OtpService::MAX_SENDS_PER_USER_PER_HOUR; $i++) {
        $service->send($user, 'email');
        $this->travel(61)->seconds();
    }

    try {
        $service->send($user, 'email');
        $this->fail('Expected OtpException');
    } catch (OtpException $e) {
        expect($e->statusCode)->toBe(429);
    }
});

test('otp send endpoint returns 429 json when capped', function () {
    Mail::fake();
    $user = User::factory()->unverified()->create(['phone_verified_at' => null]);
    $token = $user->createToken('api')->plainTextToken;
    $service = app(OtpService::class);

    for ($i = 0; $i < OtpService::MAX_SENDS_PER_USER_PER_HOUR; $i++) {
        $service->send($user, 'email');
        $this->travel(61)->seconds();
    }

    $this->withToken($token)
        ->postJson('/api/v1/auth/otp/send', ['channel' => 'email'])
        ->assertStatus(429)
        ->assertJsonStructure(['message']);
});

test('password reset emails are throttled per destination', function () {
    $user = User::factory()->create();

    for ($i = 0; $i < 3; $i++) {
        $this->post('/forgot-password', ['email' => $user->email])
            ->assertRedirect();
    }

    $this->post('/forgot-password', ['email' => $user->email])
        ->assertStatus(429);
});

test('normal otp flow still works under the limits', function () {
    Mail::fake();
    $user = User::factory()->unverified()->create(['phone_verified_at' => null]);
    $token = $user->createToken('api')->plainTextToken;

    $this->withToken($token)
        ->postJson('/api/v1/auth/otp/send', ['channel' => 'email'])
        ->assertOk();
});
