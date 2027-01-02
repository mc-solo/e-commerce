<?php

use App\Models\Category;
use App\Models\Product;
use App\Models\Subcategory;
use App\Models\User;
use Database\Seeders\CategorySeeder;
use Database\Seeders\RoleSeeder;
use Database\Seeders\SubCategorySeeder;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;

/**
 * Issue #68: posting must work for every category and
 * subcategory in the seeded catalog, not just some of them.
 * Automotives demanded a fuel type even for bikes and spare
 * parts.
 *
 * Issue #97: only Electronics, Automotives and Houses have
 * subcategories. Fashion & Beauty, Furniture & Appliances,
 * Services, Jobs, Books and Others post with category only.
 */

function seededCatalogSeller(): User
{
    Storage::fake('public');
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

function categoryPostPayload(Subcategory $sub, array $overrides = []): array
{
    return array_merge([
        'title' => 'Listing in '.$sub->category->name.' '.$sub->name,
        'subcategory_id' => $sub->id,
        'price' => 10000,
        'description' => 'Good condition, call for details.',
        'location' => 'Addis Ababa',
        'images' => [UploadedFile::fake()->image('photo.jpg')],
    ], $overrides);
}

test('only electronics automotives and houses have seeded subcategories', function () {
    seededCatalogSeller();

    $categories = Category::withCount('subcategories')->get()->keyBy('name');
    expect($categories)->toHaveCount(9)
        ->and($categories['Electronics']->subcategories_count)->toBe(4)
        ->and($categories['Automotives']->subcategories_count)->toBe(3)
        ->and($categories['Houses']->subcategories_count)->toBe(3);
    foreach (['Fashion & Beauty', 'Furniture & Appliances', 'Services', 'Jobs', 'Books', 'Others'] as $name) {
        expect($categories[$name]->subcategories_count)->toBe(0, $name.' must have no subcategories');
    }
});

test('posting works in every top level category', function () {
    $seller = seededCatalogSeller();

    foreach (Category::with('subcategories.category')->get() as $category) {
        $sub = $category->subcategories->first();
        $overrides = $category->name === 'Automotives' ? ['fuel_type' => 'petrol'] : [];
        if ($sub) {
            $payload = categoryPostPayload($sub, $overrides);
        } else {
            // Category-only categories send no subcategory.
            $payload = array_merge([
                'title' => 'Listing in '.$category->name,
                'category_id' => $category->id,
                'price' => 10000,
                'description' => 'Good condition, call for details.',
                'location' => 'Addis Ababa',
                'images' => [UploadedFile::fake()->image('photo.jpg')],
            ], $overrides);
        }

        $response = $this->actingAs($seller)->post('/products', $payload);

        $product = Product::where('category_id', $category->id)->latest('id')->first();
        expect($product)->not->toBeNull($category->name.' posting created no product')
            ->and($product->subcategory_id)->toBe($sub?->id);
        $response->assertRedirect(route('products.posted', $product));

        // Posted confirmation page opens for the owner.
        $this->withoutVite();
        $this->actingAs($seller)->get(route('products.posted', $product))->assertOk();
    }

    expect(Product::count())->toBe(9);
});

test('posting works in every seeded subcategory', function () {
    $seller = seededCatalogSeller();

    foreach (Subcategory::with('category')->get() as $sub) {
        $overrides = [];
        if ($sub->category->name === 'Automotives' && $sub->name === 'Cars') {
            $overrides['fuel_type'] = 'ev';
        }

        $this->actingAs($seller)
            ->post('/products', categoryPostPayload($sub, $overrides))
            ->assertSessionHasNoErrors()
            ->assertRedirect();

        expect(Product::where('subcategory_id', $sub->id)->exists())
            ->toBeTrue($sub->category->name.' / '.$sub->name.' posting failed');
    }
});

test('bikes and spare parts post without fuel type, cars still require it', function () {
    $seller = seededCatalogSeller();
    $auto = Category::with('subcategories.category')->where('name', 'Automotives')->firstOrFail();

    foreach (['Bikes', 'Spare Parts'] as $name) {
        $sub = $auto->subcategories->firstWhere('name', $name);
        $this->actingAs($seller)
            ->post('/products', categoryPostPayload($sub))
            ->assertSessionHasNoErrors()
            ->assertRedirect();
        expect(Product::where('subcategory_id', $sub->id)->sole()->fuel_type)->toBeNull();
    }

    $cars = $auto->subcategories->firstWhere('name', 'Cars');
    $this->actingAs($seller)
        ->post('/products', categoryPostPayload($cars))
        ->assertSessionHasErrors('fuel_type');
});

test('posting with category only works for six and is rejected for three', function () {
    $seller = seededCatalogSeller();

    foreach (Category::with('subcategories.category')->get() as $category) {
        $overrides = $category->name === 'Automotives' ? ['fuel_type' => 'petrol'] : [];
        $payload = array_merge([
            'title' => 'Category only '.$category->name,
            'category_id' => $category->id,
            'price' => 10000,
            'location' => 'Addis Ababa',
            'images' => [UploadedFile::fake()->image('photo.jpg')],
        ], $overrides);

        $response = $this->actingAs($seller)->post('/products', $payload);
        $product = Product::where('title', 'Category only '.$category->name)->first();

        if ($category->requiresSubcategory()) {
            // No silent first-subcategory fallback (issue #97).
            $response->assertSessionHasErrors('subcategory_id');
            expect($product)->toBeNull($category->name.' must require a subcategory');
        } else {
            $response->assertSessionHasNoErrors();
            expect($product)->not->toBeNull($category->name.' category-only posting created no product')
                ->and($product->subcategory_id)->toBeNull()
                ->and($product->category_id)->toBe($category->id);
        }
    }
});
