<?php

use App\Models\ArchivedListing;
use App\Models\Category;
use App\Models\Product;
use App\Models\Subcategory;
use App\Models\User;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Route;
use Illuminate\Support\Facades\Storage;
use Spatie\Permission\Models\Role;

function expiryFixture(): array
{
    Storage::fake('public');
    config(['scout.driver' => 'database', 'filesystems.image_disk' => 'public']);
    foreach (['master_admin', 'moderator', 'user'] as $role) {
        Role::firstOrCreate(['name' => $role]);
    }
    $seller = User::factory()->create([
        'name' => 'Seller One',
        'phone_number' => '+251911222333',
        'telegram_username' => 'seller_one',
    ]);
    $seller->forceFill(['email_verified_at' => now(), 'phone_verified_at' => now()])->save();
    $seller->assignRole('user');
    $cat = Category::create(['name' => 'Electronics', 'slug' => 'electronics-'.uniqid(), 'is_active' => true, 'position' => 1]);
    $sub = Subcategory::create(['category_id' => $cat->id, 'name' => 'Phones', 'slug' => 'phones-'.uniqid()]);

    return compact('seller', 'cat', 'sub');
}

function makeListing(array $f, array $attrs = []): Product
{
    $product = Product::create(array_merge([
        'user_id' => $f['seller']->id,
        'subcategory_id' => $f['sub']->id,
        'title' => 'Expiry Test Phone',
        'brand' => 'Samsung',
        'price' => 10000,
        'condition' => 'used',
        'location' => 'Addis Ababa',
        'description' => 'Good phone, one owner.',
        'is_active' => true,
    ], $attrs));
    if (isset($attrs['created_at'])) {
        $product->forceFill(['created_at' => $attrs['created_at']])->saveQuietly();
    }
    Storage::disk('public')->put('products/expiry-test.jpg', 'fake-image');
    $product->images()->create(['path' => 'products/expiry-test.jpg', 'position' => 0, 'is_primary' => true]);

    return $product->refresh();
}

test('fresh listing expires exactly 30 days after creation', function () {
    $f = expiryFixture();
    $product = makeListing($f);

    expect($product->created_at->diffInDays($product->expires_at))->toBe(30.0)
        ->and($product->is_expired)->toBeFalse()
        ->and($product->days_remaining)->toBe(30);
});

test('expired ad is gone from list search suggestions facets and detail', function () {
    $f = expiryFixture();
    $live = makeListing($f, ['title' => 'Livephone Visible']);
    $dead = makeListing($f, [
        'title' => 'Deadphone Hidden',
        'created_at' => now()->subDays(31),
        'expires_at' => now()->subDay(),
    ]);

    $this->getJson('/api/v1/products?q=phone')->assertOk()
        ->assertJsonMissing(['title' => 'Deadphone Hidden']);
    $this->getJson('/api/v1/products')->assertOk()
        ->assertJsonMissing(['title' => 'Deadphone Hidden'])
        ->assertJsonFragment(['title' => 'Livephone Visible']);
    $this->getJson('/api/v1/search/suggestions?q=deadphone')->assertOk()
        ->assertJsonCount(0, 'products');
    $this->getJson('/api/v1/products/facets')->assertOk()
        ->assertJsonPath('data.categories.0.products_count', 1);
    $this->get($dead->url)->assertStatus(410);
    $this->getJson('/api/v1/products/'.$dead->slug)->assertStatus(410);
    // Even the owner cannot see or renew it; it is gone.
    $this->actingAs($f['seller'])->get($dead->url)->assertStatus(410);
    expect(Route::has('products.renew'))->toBeFalse();
});

test('purge command deletes images and archives text metadata only', function () {
    $f = expiryFixture();
    $dead = makeListing($f, [
        'created_at' => now()->subDays(31),
        'expires_at' => now()->subDay(),
    ]);

    Artisan::call('products:purge-expired');

    Storage::disk('public')->assertMissing('products/expiry-test.jpg');
    expect(Product::withTrashed()->find($dead->id)->trashed())->toBeTrue()
        ->and($dead->images()->count())->toBe(0);

    $archive = ArchivedListing::firstOrFail();
    expect($archive->title)->toBe('Expiry Test Phone')
        ->and($archive->poster_name)->toBe('Seller One')
        ->and($archive->poster_phone)->toBe('+251911222333')
        ->and($archive->poster_telegram_username)->toBe('seller_one')
        ->and($archive->category_name)->toBe('Electronics')
        ->and($archive->subcategory_name)->toBe('Phones')
        ->and((float) $archive->price)->toBe(10000.0)
        ->and($archive->description)->toBe('Good phone, one owner.')
        ->and($archive->posted_at->toDateString())->toBe(now()->subDays(31)->toDateString())
        ->and($archive->removed_at)->not->toBeNull()
        ->and($archive->public_id)->toBe($dead->public_id);
});

test('archived table: every staff role allowed, regular user and guest forbidden', function () {
    $f = expiryFixture();
    ArchivedListing::create(['title' => 'Old Ad', 'poster_name' => 'Seller One', 'user_id' => $f['seller']->id]);

    // Guests first, before any auth header is set on the test client.
    $this->get('/archived-listings')->assertRedirect();
    $this->getJson('/api/v1/admin/archived-listings')->assertUnauthorized();

    foreach (['master_admin', 'moderator'] as $role) {
        $staff = User::factory()->create();
        $staff->forceFill(['email_verified_at' => now(), 'phone_verified_at' => now()])->save();
        $staff->assignRole($role);
        $this->actingAs($staff)->get('/archived-listings')->assertOk();
        $token = $staff->createToken('t')->plainTextToken;
        $this->withToken($token)->getJson('/api/v1/admin/archived-listings')
            ->assertOk()->assertJsonPath('data.0.title', 'Old Ad');
    }

    // The poster themselves and any regular user cannot see it.
    $this->actingAs($f['seller'])->get('/archived-listings')->assertForbidden();
    $token = $f['seller']->createToken('t')->plainTextToken;
    $this->withToken($token)->getJson('/api/v1/admin/archived-listings')->assertForbidden();

});

test('posting works when R2 is selected but not configured', function () {
    $f = expiryFixture();
    config([
        'filesystems.image_disk' => 'r2',
        'filesystems.disks.r2.key' => null,
        'filesystems.disks.r2.secret' => null,
        'filesystems.disks.r2.bucket' => null,
        'filesystems.disks.r2.endpoint' => null,
    ]);
    expect(\App\Models\ProductImage::disk())->toBe('public');

    $this->actingAs($f['seller'])->post('/products', [
        'title' => 'R2 Fallback Phone',
        'subcategory_id' => $f['sub']->id,
        'price' => 5000,
        'condition' => 'used',
        'location' => 'Addis Ababa',
        'images' => [UploadedFile::fake()->image('a.jpg')],
    ])->assertRedirect();

    expect(Product::where('title', 'R2 Fallback Phone')->exists())->toBeTrue();
});

test('search falls back to database when meilisearch is unreachable', function () {
    $f = expiryFixture();
    makeListing($f, ['title' => 'Fallbackphone Searchable']);
    config(['scout.driver' => 'meilisearch', 'scout.meilisearch.host' => 'http://127.0.0.1:7700']);

    $this->getJson('/api/v1/products?q=fallbackphone')->assertOk()
        ->assertJsonFragment(['title' => 'Fallbackphone Searchable']);
    $this->getJson('/api/v1/search/suggestions?q=fallback')->assertOk()
        ->assertJsonPath('products.0.title', 'Fallbackphone Searchable');
});

test('cover_index chooses the cover photo on create', function () {
    $f = expiryFixture();
    $token = $f['seller']->createToken('t')->plainTextToken;

    $response = $this->withToken($token)->post('/api/v1/products', [
        'title' => 'Cover Choice Phone',
        'subcategory_id' => $f['sub']->id,
        'price' => 7000,
        'condition' => 'used',
        'location' => 'Addis Ababa',
        'cover_index' => 1,
        'images' => [
            UploadedFile::fake()->image('first.jpg', 100, 100),
            UploadedFile::fake()->image('second.jpg', 300, 200),
            UploadedFile::fake()->image('third.jpg', 100, 100),
        ],
    ])->assertCreated();

    $product = Product::where('title', 'Cover Choice Phone')->firstOrFail();
    $images = $product->images()->orderBy('position')->get();
    expect($images)->toHaveCount(3)
        ->and($images[0]->is_primary)->toBeTrue()
        ->and($images[0]->path)->toContain('products/')
        ->and($response->json('data.primary_image.is_primary'))->toBeTrue()
        ->and($response->json('data.expires_at'))->not->toBeNull();

    // Cover really is the second upload (300x200, distinct size).
    $size = getimagesizefromstring(Storage::disk('public')->get($images[0]->path));
    expect($images->where('is_primary', true))->toHaveCount(1)
        ->and($size[0])->toBe(300)
        ->and($size[1])->toBe(200);
});
