<?php

use App\Models\Category;
use App\Models\Product;
use App\Models\Subcategory;
use App\Models\User;
use Database\Seeders\CategorySeeder;
use Database\Seeders\RoleSeeder;
use Database\Seeders\SubCategorySeeder;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;

/**
 * Issue #97: subcategories exist only for Electronics,
 * Automotives and Houses. Fashion & Beauty, Furniture &
 * Appliances, Services, Jobs, Books and Others post with
 * category only, and a sent subcategory_id is a 422, never
 * silently replaced by a first-subcategory fallback.
 */

function subcatRemovalSeller(): User
{
    Storage::fake('public');
    config(['scout.driver' => 'database', 'filesystems.image_disk' => 'public']);
    (new RoleSeeder)->run();
    (new CategorySeeder)->run();
    (new SubCategorySeeder)->run();

    $user = User::factory()->create([
        'name' => 'Seller One',
        'phone_number' => '+251912345678',
    ]);
    $user->forceFill(['email_verified_at' => now(), 'phone_verified_at' => now()])->save();
    $user->assignRole('user');

    return $user;
}

function subcatRemovalPayload(array $overrides = []): array
{
    return array_merge([
        'title' => 'A listing title',
        'price' => 10000,
        'location' => 'Addis Ababa',
        'images' => [UploadedFile::fake()->image('photo.jpg')],
    ], $overrides);
}

test('seeder gives subcategories only to electronics automotives and houses', function () {
    subcatRemovalSeller();

    $byName = Category::with('subcategories')->get()->keyBy('name');
    expect($byName['Electronics']->subcategories->pluck('name')->all())
        ->toBe(['Mobile Phones', 'Tablets', 'Computers & Laptops', 'Gadgets'])
        ->and($byName['Automotives']->subcategories->pluck('name')->all())
        ->toBe(['Cars', 'Bikes', 'Spare Parts'])
        ->and($byName['Houses']->subcategories->pluck('name')->all())
        ->toBe(['Rent', 'Sale', 'Land']);
    foreach (Category::NO_SUBCATEGORY_NAMES as $name) {
        expect($byName[$name]->subcategories)->toBeEmpty($name)
            ->and($byName[$name]->hasSubcategories())->toBeFalse($name);
    }
});

test('api posting succeeds for each of the six without a subcategory', function () {
    $seller = subcatRemovalSeller();
    $token = $seller->createToken('test')->plainTextToken;

    foreach (Category::NO_SUBCATEGORY_NAMES as $name) {
        $category = Category::where('name', $name)->firstOrFail();
        $this->withToken($token)->postJson('/api/v1/products', subcatRemovalPayload([
            'title' => 'Listing in '.$name,
            'category_id' => $category->id,
        ]))->assertCreated()
            ->assertJsonPath('data.category_id', $category->id)
            ->assertJsonPath('data.category.name', $name)
            ->assertJsonPath('data.subcategory_id', null)
            ->assertJsonPath('data.subcategory', null);
    }

    expect(Product::whereNull('subcategory_id')->count())->toBe(6);
});

test('api posting rejects a subcategory for each of the six', function () {
    $seller = subcatRemovalSeller();
    $token = $seller->createToken('test')->plainTextToken;
    $phones = Subcategory::where('name', 'Mobile Phones')->firstOrFail();

    foreach (Category::NO_SUBCATEGORY_NAMES as $name) {
        $category = Category::where('name', $name)->firstOrFail();
        $this->withToken($token)->postJson('/api/v1/products', subcatRemovalPayload([
            'category_id' => $category->id,
            'subcategory_id' => $phones->id,
        ]))->assertUnprocessable()->assertJsonValidationErrors('subcategory_id');
    }

    // A stale subcategory row under Books is rejected too,
    // with or without category_id.
    $books = Category::where('name', 'Books')->firstOrFail();
    $stale = Subcategory::create(['category_id' => $books->id, 'name' => 'Fiction', 'slug' => '/books/fiction']);
    $this->withToken($token)->postJson('/api/v1/products', subcatRemovalPayload([
        'category_id' => $books->id,
        'subcategory_id' => $stale->id,
    ]))->assertUnprocessable()->assertJsonValidationErrors('subcategory_id');
    $this->withToken($token)->postJson('/api/v1/products', subcatRemovalPayload([
        'subcategory_id' => $stale->id,
    ]))->assertUnprocessable()->assertJsonValidationErrors('subcategory_id');

    expect(Product::count())->toBe(0);
});

test('api posting requires a subcategory for the three', function () {
    $seller = subcatRemovalSeller();
    $token = $seller->createToken('test')->plainTextToken;

    foreach (Category::SUBCATEGORY_NAMES as $name) {
        $category = Category::where('name', $name)->firstOrFail();
        $this->withToken($token)->postJson('/api/v1/products', subcatRemovalPayload([
            'category_id' => $category->id,
            'fuel_type' => 'petrol',
        ]))->assertUnprocessable()->assertJsonValidationErrors('subcategory_id');
    }

    expect(Product::count())->toBe(0);
});

test('api posting rejects a subcategory from another category', function () {
    $seller = subcatRemovalSeller();
    $token = $seller->createToken('test')->plainTextToken;
    $electronics = Category::where('name', 'Electronics')->firstOrFail();
    $cars = Subcategory::where('name', 'Cars')->firstOrFail();

    $this->withToken($token)->postJson('/api/v1/products', subcatRemovalPayload([
        'category_id' => $electronics->id,
        'subcategory_id' => $cars->id,
    ]))->assertUnprocessable()->assertJsonValidationErrors('subcategory_id');

    expect(Product::count())->toBe(0);
});

test('api update keeps category only listings and rejects subcategory for six', function () {
    $seller = subcatRemovalSeller();
    $token = $seller->createToken('test')->plainTextToken;
    $books = Category::where('name', 'Books')->firstOrFail();
    $phones = Subcategory::where('name', 'Mobile Phones')->firstOrFail();

    $created = $this->withToken($token)->postJson('/api/v1/products', subcatRemovalPayload([
        'title' => 'Old book title',
        'category_id' => $books->id,
    ]))->assertCreated();
    $id = $created->json('data.id');

    $this->withToken($token)->postJson("/api/v1/products/{$id}", subcatRemovalPayload([
        'title' => 'New book title',
        'category_id' => $books->id,
        'images' => [],
    ]))->assertOk()
        ->assertJsonPath('data.title', 'New book title')
        ->assertJsonPath('data.subcategory_id', null);

    $this->withToken($token)->postJson("/api/v1/products/{$id}", subcatRemovalPayload([
        'title' => 'New book title',
        'category_id' => $books->id,
        'subcategory_id' => $phones->id,
        'images' => [],
    ]))->assertUnprocessable()->assertJsonValidationErrors('subcategory_id');
});

test('web posting books category only works and electronics without subcategory fails', function () {
    $seller = subcatRemovalSeller();
    $books = Category::where('name', 'Books')->firstOrFail();
    $electronics = Category::where('name', 'Electronics')->firstOrFail();

    $this->actingAs($seller)->post('/products', subcatRemovalPayload([
        'title' => 'Web book listing',
        'category_id' => $books->id,
    ]))->assertSessionHasNoErrors()->assertRedirect();
    expect(Product::where('title', 'Web book listing')->sole()->subcategory_id)->toBeNull();

    $this->actingAs($seller)->post('/products', subcatRemovalPayload([
        'title' => 'Web phone listing',
        'category_id' => $electronics->id,
    ]))->assertSessionHasErrors('subcategory_id');
    expect(Product::where('title', 'Web phone listing')->exists())->toBeFalse();
});

test('categories and facets payloads offer no subcategories for the six', function () {
    subcatRemovalSeller();

    $categories = collect($this->getJson('/api/v1/categories')->assertOk()->json('data'))->keyBy('name');
    foreach (Category::NO_SUBCATEGORY_NAMES as $name) {
        expect($categories[$name]['subcategories'])->toBe([], $name)
            ->and($categories[$name]['has_subcategories'])->toBeFalse($name);
    }
    foreach (Category::SUBCATEGORY_NAMES as $name) {
        expect($categories[$name]['subcategories'])->not->toBeEmpty($name)
            ->and($categories[$name]['has_subcategories'])->toBeTrue($name);
    }

    $facets = collect($this->getJson('/api/v1/products/facets')->assertOk()->json('data.categories'))->keyBy('name');
    foreach (Category::NO_SUBCATEGORY_NAMES as $name) {
        expect($facets[$name]['subcategories'])->toBe([], $name)
            ->and($facets[$name]['has_subcategories'])->toBeFalse($name);
    }
});

test('list and detail payloads show no subcategory for the six', function () {
    $seller = subcatRemovalSeller();
    $books = Category::where('name', 'Books')->firstOrFail();
    $product = Product::create([
        'user_id' => $seller->id,
        'category_id' => $books->id,
        'subcategory_id' => null,
        'title' => 'A used novel',
        'price' => 500,
        'location' => 'Addis Ababa',
    ]);

    $this->getJson('/api/v1/products?category_id='.$books->id)
        ->assertOk()
        ->assertJsonPath('data.0.category.name', 'Books')
        ->assertJsonPath('data.0.subcategory_id', null)
        ->assertJsonPath('data.0.subcategory', null);

    $this->getJson('/api/v1/products/'.$product->slug)
        ->assertOk()
        ->assertJsonPath('data.category.name', 'Books')
        ->assertJsonPath('data.subcategory_id', null)
        ->assertJsonPath('data.subcategory', null);

    $this->withoutVite();
    $this->get($product->url)
        ->assertOk()
        ->assertInertia(fn ($page) => $page
            ->component('Products/ProductDetails')
            ->where('product.category.name', 'Books')
            ->where('product.subcategory', null));
});

test('admin api cannot create a subcategory under the six but can under the three', function () {
    subcatRemovalSeller();
    $admin = User::factory()->create(['name' => 'Admin One']);
    $admin->forceFill(['email_verified_at' => now(), 'phone_verified_at' => now()])->save();
    $admin->assignRole('admin');
    $token = $admin->createToken('test')->plainTextToken;

    foreach (Category::NO_SUBCATEGORY_NAMES as $name) {
        $category = Category::where('name', $name)->firstOrFail();
        $this->withToken($token)
            ->postJson("/api/v1/admin/categories/{$category->id}/subcategories", ['name' => 'Nope'])
            ->assertUnprocessable();
    }
    expect(Subcategory::where('name', 'Nope')->exists())->toBeFalse();

    $electronics = Category::where('name', 'Electronics')->firstOrFail();
    $this->withToken($token)
        ->postJson("/api/v1/admin/categories/{$electronics->id}/subcategories", ['name' => 'Cameras'])
        ->assertCreated()
        ->assertJsonPath('data.name', 'Cameras');
});

test('migration nulls products and deletes subcategories for the six', function () {
    $seller = subcatRemovalSeller();

    // Stale pre-migration data: subcategories under Books and
    // Jobs with listings pointing at them, one listing whose
    // category only exists through its subcategory.
    $books = Category::where('name', 'Books')->firstOrFail();
    $jobs = Category::where('name', 'Jobs')->firstOrFail();
    $fiction = Subcategory::create(['category_id' => $books->id, 'name' => 'Fiction', 'slug' => '/books/fiction']);
    $software = Subcategory::create(['category_id' => $jobs->id, 'name' => 'Software', 'slug' => '/jobs/software']);
    $book = Product::create([
        'user_id' => $seller->id, 'subcategory_id' => $fiction->id,
        'title' => 'Stale book', 'price' => 300, 'location' => 'Addis Ababa',
    ]);
    DB::table('products')->where('id', $book->id)->update(['category_id' => null]);
    $job = Product::create([
        'user_id' => $seller->id, 'category_id' => $jobs->id, 'subcategory_id' => $software->id,
        'title' => 'Stale job', 'price' => 300, 'location' => 'Addis Ababa',
    ]);
    $phones = Subcategory::where('name', 'Mobile Phones')->firstOrFail();
    $phone = Product::create([
        'user_id' => $seller->id, 'subcategory_id' => $phones->id,
        'title' => 'Kept phone', 'price' => 300, 'location' => 'Addis Ababa',
    ]);

    $migration = require database_path('migrations/2027_01_02_000002_remove_subcategories_for_six_categories.php');
    $migration->up();

    expect($book->refresh()->subcategory_id)->toBeNull()
        ->and($book->category_id)->toBe($books->id)
        ->and($job->refresh()->subcategory_id)->toBeNull()
        ->and($job->category_id)->toBe($jobs->id)
        ->and($phone->refresh()->subcategory_id)->toBe($phones->id)
        ->and(Subcategory::withTrashed()->whereIn('category_id', [$books->id, $jobs->id])->count())->toBe(0)
        ->and(Subcategory::where('name', 'Mobile Phones')->exists())->toBeTrue();

    // Down re-seeds the old subcategories without inventing
    // product assignments.
    $migration->down();
    expect(Subcategory::where('slug', '/books/fiction')->exists())->toBeTrue()
        ->and($book->refresh()->subcategory_id)->toBeNull();
});
