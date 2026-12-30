<?php

use App\Models\Category;
use App\Models\Product;
use App\Models\Subcategory;
use App\Models\User;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;

/**
 * Issue #88 design requirements, web and backend: Google button
 * on login, logout success flash, condition removal, and the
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
        'negotiable' => 1,
        'description' => 'Works well.',
        'location' => 'Addis Ababa',
        'images' => [UploadedFile::fake()->image('a.webp')],
    ], $overrides);
}

test('posting without condition succeeds on web and stores null', function () {
    $f = designReqsFixture();

    $this->actingAs($f['user'])
        ->post('/products', designReqsPayload($f['sub']))
        ->assertRedirect();

    expect(Product::where('title', 'Samsung Galaxy A54 128GB')->value('condition'))->toBeNull();
});

test('posting without condition succeeds on the api and returns condition null', function () {
    $f = designReqsFixture();
    $token = $f['user']->createToken('api')->plainTextToken;

    $this->withToken($token)
        ->post('/api/v1/products', designReqsPayload($f['sub']))
        ->assertCreated()
        ->assertJsonPath('data.condition', null);

    expect(Product::where('title', 'Samsung Galaxy A54 128GB')->value('condition'))->toBeNull();
});

test('old clients still sending condition succeed on web and api and store null', function () {
    $f = designReqsFixture();

    $this->actingAs($f['user'])
        ->post('/products', designReqsPayload($f['sub'], [
            'title' => 'Web Old Client Phone',
            'condition' => 'used',
        ]))
        ->assertRedirect();

    $token = $f['user']->createToken('api')->plainTextToken;
    $this->withToken($token)
        ->post('/api/v1/products', designReqsPayload($f['sub'], [
            'title' => 'Api Old Client Phone',
            'condition' => 'refurbished',
        ]))
        ->assertCreated()
        ->assertJsonPath('data.condition', null);

    expect(Product::where('title', 'Web Old Client Phone')->value('condition'))->toBeNull()
        ->and(Product::where('title', 'Api Old Client Phone')->value('condition'))->toBeNull();
});

test('updating without condition succeeds and clears any stored condition', function () {
    $f = designReqsFixture();
    $product = Product::factory()->create([
        'user_id' => $f['user']->id,
        'subcategory_id' => $f['sub']->id,
        'category_id' => $f['cat']->id,
        'condition' => 'used',
        'location' => 'Addis Ababa',
    ]);
    $product->images()->create(['path' => 'products/seed.jpg', 'position' => 0, 'is_primary' => true]);

    $this->actingAs($f['user'])
        ->put('/products/'.$product->slug, [
            'title' => 'Updated Phone Title',
            'subcategory_id' => $f['sub']->id,
            'price' => 20000,
            'location' => 'Hawassa',
        ])
        ->assertRedirect();

    expect($product->fresh()->condition)->toBeNull()
        ->and($product->fresh()->location)->toBe('Hawassa');
});

test('facets drop condition and filter endpoints ignore it', function () {
    $f = designReqsFixture();
    Product::factory()->create([
        'user_id' => $f['user']->id,
        'subcategory_id' => $f['sub']->id,
        'category_id' => $f['cat']->id,
        'title' => 'Facet Phone',
        'condition' => 'used',
        'location' => 'Addis Ababa',
        'is_active' => true,
    ]);

    $facets = $this->getJson('/api/v1/products/facets')->assertOk();
    expect($facets->json('data'))->not->toHaveKey('conditions');

    $this->getJson('/api/v1/products?condition=new')
        ->assertOk()
        ->assertJsonPath('data.0.title', 'Facet Phone')
        ->assertJsonPath('data.0.condition', null);
    $this->getJson('/api/v1/products?condition=broken')->assertOk();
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
