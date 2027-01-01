<?php

use App\Models\Category;
use App\Models\Product;
use App\Models\Subcategory;
use App\Models\User;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;

/**
 * Issue #88 design requirements, web and backend: Google button
 * on login, logout success flash, removed fields, and the
 * post flow step order.
 */

function designReqsFixture(): array
{
    Storage::fake('public');
    $user = User::factory()->create([
        'name' => 'Seller One',
        'phone_number' => '+2519'.random_int(10000000, 99999999),
    ]);
    $user->forceFill(['email_verified_at' => now(), 'phone_verified_at' => now()])->save();
    $user->assignRole(\Spatie\Permission\Models\Role::firstOrCreate(['name' => 'user']));

    $cat = Category::create(['name' => 'Electronics', 'slug' => 'electronics-'.uniqid(), 'is_active' => true, 'position' => 1]);
    $sub = Subcategory::create(['category_id' => $cat->id, 'name' => 'Phones', 'slug' => 'phones-'.uniqid()]);

    return compact('user', 'cat', 'sub');
}

function designReqsPayload($sub, array $overrides = []): array
{
    return array_merge([
        'title' => 'Samsung Galaxy A54 128GB',
        'subcategory_id' => $sub->id,
        'brand' => 'Samsung',
        'price' => 25000,
        'description' => 'Works well.',
        'location' => 'Addis Ababa',
        'images' => [UploadedFile::fake()->image('a.webp')],
    ], $overrides);
}

test('removed fields are gone from the api payload and the database', function () {
    $f = designReqsFixture();
    $token = $f['user']->createToken('api')->plainTextToken;

    $response = $this->withToken($token)
        ->post('/api/v1/products', designReqsPayload($f['sub']))
        ->assertCreated();

    expect($response->json('data'))->not->toHaveKeys(['condition', 'negotiable', 'tenure'])
        ->and(\Illuminate\Support\Facades\Schema::hasColumn('products', 'condition'))->toBeFalse()
        ->and(\Illuminate\Support\Facades\Schema::hasColumn('products', 'negotiable'))->toBeFalse()
        ->and(\Illuminate\Support\Facades\Schema::hasColumn('products', 'tenure'))->toBeFalse();
});

test('facets have no condition or tenure options', function () {
    designReqsFixture();

    $facets = $this->getJson('/api/v1/products/facets')->assertOk();
    expect($facets->json('data'))->not->toHaveKeys(['conditions', 'tenures']);
    $this->get('/?condition=used')->assertOk();
});

test('logout redirects home with a success flash', function () {
    $user = User::factory()->create();

    $this->actingAs($user)
        ->post('/logout')
        ->assertRedirect('/')
        ->assertSessionHas('success', 'Successfully logged out');

    $this->assertGuest();
});

test('login page offers google coming soon below telegram', function () {
    $this->get('/login')
        ->assertOk()
        ->assertInertia(fn ($page) => $page
            ->component('auth/login')
            ->where('google_coming_soon', true));
});

test('post flow steps run location, photos, details, price, review', function () {
    $source = file_get_contents(resource_path('js/components/post-flow.tsx'));

    expect($source)->toContain("const STEPS = ['Location', 'Photos', 'Details', 'Price', 'Review'];")
        // Old drafts saved under the previous step order still load:
        // the restore path maps their step numbers and drops the
        // removed condition field instead of crashing.
        ->toContain('oldStepMap')
        ->toContain('delete draftFields.condition')
        ->not->toContain("data.append('condition'");
});
