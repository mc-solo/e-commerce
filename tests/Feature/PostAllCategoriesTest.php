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
 * Others had no subcategory at all, and Automotives demanded a
 * fuel type even for bikes and spare parts.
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
        'negotiable' => 0,
        'description' => 'Good condition, call for details.',
        'condition' => 'used',
        'location' => 'Addis Ababa',
        'images' => [UploadedFile::fake()->image('photo.jpg')],
    ], $overrides);
}

test('every seeded category has at least one subcategory to post under', function () {
    seededCatalogSeller();

    $categories = Category::withCount('subcategories')->get();
    expect($categories)->toHaveCount(9);
    foreach ($categories as $category) {
        expect($category->subcategories_count)->toBeGreaterThan(0, $category->name.' has no subcategory');
    }
});

test('posting works in every top level category', function () {
    $seller = seededCatalogSeller();

    foreach (Category::with('subcategories.category')->get() as $category) {
        $sub = $category->subcategories->first();
        $overrides = match ($category->name) {
            'Houses' => ['tenure' => 'rent'],
            'Automotives' => ['fuel_type' => 'petrol'],
            default => [],
        };

        $response = $this->actingAs($seller)
            ->post('/products', categoryPostPayload($sub, $overrides));

        $product = Product::where('subcategory_id', $sub->id)->latest('id')->first();
        expect($product)->not->toBeNull($category->name.' posting created no product');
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
        // Houses Rent and Sale carry their tenure in the
        // subcategory itself, Land gets it from the form chip.
        if ($sub->category->name === 'Houses' && $sub->name === 'Land') {
            $overrides['tenure'] = 'sale';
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

test('houses rent and sale subcategories set tenure without the chip', function () {
    $seller = seededCatalogSeller();
    $houses = Category::with('subcategories.category')->where('name', 'Houses')->firstOrFail();

    foreach (['Rent' => 'rent', 'Sale' => 'sale'] as $name => $tenure) {
        $sub = $houses->subcategories->firstWhere('name', $name);
        $this->actingAs($seller)
            ->post('/products', categoryPostPayload($sub))
            ->assertSessionHasNoErrors()
            ->assertRedirect();
        expect(Product::where('subcategory_id', $sub->id)->sole()->tenure)->toBe($tenure);
    }
});

test('posting with category only resolves a subcategory', function () {
    $seller = seededCatalogSeller();

    foreach (Category::with('subcategories.category')->get() as $category) {
        $overrides = match ($category->name) {
            'Houses' => ['tenure' => 'rent'],
            'Automotives' => ['fuel_type' => 'petrol'],
            default => [],
        };
        $payload = categoryPostPayload($category->subcategories->first(), $overrides);
        unset($payload['subcategory_id']);
        $payload['category_id'] = $category->id;
        $payload['title'] = 'Category only '.$category->name;

        $this->actingAs($seller)->post('/products', $payload)
            ->assertSessionHasNoErrors();

        $product = Product::where('title', 'Category only '.$category->name)->first();
        expect($product)->not->toBeNull($category->name.' category-only posting created no product')
            ->and($product->subcategory_id)->toBe($category->subcategories->first()->id)
            ->and($product->category_id)->toBe($category->id);
    }
});
