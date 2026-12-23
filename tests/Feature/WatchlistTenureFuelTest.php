<?php
use App\Models\Category;
use App\Models\Product;
use App\Models\Subcategory;
use App\Models\User;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;

function api64Fixture(): array {
    $seller = User::factory()->create(['phone_number' => '+251911111111', 'phone_verified_at' => now()]);
    $houses = Category::create(['name' => 'Houses', 'slug' => 'houses-'.uniqid(), 'is_active' => true, 'position' => 4]);
    $rent = Subcategory::create(['category_id' => $houses->id, 'name' => 'Rent', 'slug' => 'rent-'.uniqid()]);
    $cars = Category::create(['name' => 'Automotives', 'slug' => 'auto-'.uniqid(), 'is_active' => true, 'position' => 3]);
    $carSub = Subcategory::create(['category_id' => $cars->id, 'name' => 'Cars', 'slug' => 'cars-'.uniqid()]);
    $make = fn (array $a) => Product::factory()->create(array_merge(['user_id' => $seller->id, 'is_active' => true, 'location' => 'Addis Ababa', 'condition' => 'used'], $a));
    $houseRent = $make(['title' => 'Bole Apartment Rent', 'category_id' => $houses->id, 'subcategory_id' => $rent->id, 'price' => 25000, 'tenure' => 'rent']);
    $houseSale = $make(['title' => 'CMC House Sale', 'category_id' => $houses->id, 'subcategory_id' => $rent->id, 'price' => 9000000, 'tenure' => 'sale']);
    $ev = $make(['title' => 'BYD EV', 'category_id' => $cars->id, 'subcategory_id' => $carSub->id, 'price' => 3500000, 'fuel_type' => 'ev']);
    $petrol = $make(['title' => 'Corolla Petrol', 'category_id' => $cars->id, 'subcategory_id' => $carSub->id, 'price' => 3800000, 'fuel_type' => 'petrol']);
    return compact('seller', 'houses', 'rent', 'cars', 'carSub', 'houseRent', 'houseSale', 'ev', 'petrol');
}

test('api filters houses by tenure and cars by fuel, contract fields present', function () {
    $f = api64Fixture();
    $titles = fn ($r) => collect($r->json('data'))->pluck('title')->all();
    expect($titles($this->getJson('/api/v1/products?tenure=rent')->assertOk()))->toBe(['Bole Apartment Rent']);
    expect($titles($this->getJson('/api/v1/products?fuel_type=ev')->assertOk()))->toBe(['BYD EV']);
    $this->getJson('/api/v1/products?tenure=lease')->assertUnprocessable();
    $detail = $this->getJson('/api/v1/products/'.$f['ev']->slug)->assertOk();
    $detail->assertJsonPath('data.fuel_type', 'ev')
        ->assertJsonPath('data.tenure', null)
        ->assertJsonPath('data.is_watchlisted', false)
        ->assertJsonPath('data.seller.phone_number', '+251911111111');
    expect($detail->json('data.posted_at'))->not->toBeNull()
        ->and($detail->json('data.posted_at'))->toBe($detail->json('data.created_at'));
    $list = $this->getJson('/api/v1/products?category_id='.$f['houses']->id.'&min_price=10000&max_price=30000')->assertOk();
    expect($titles($list))->toBe(['Bole Apartment Rent']);
    expect($list->json('data.0.tenure'))->toBe('rent');
});

test('watchlist api requires auth, toggles without duplicates, isolates users', function () {
    $f = api64Fixture();
    $this->getJson('/api/v1/watchlist')->assertUnauthorized();
    $this->postJson('/api/v1/products/'.$f['ev']->id.'/watchlist')->assertUnauthorized();
    $buyer = User::factory()->create();
    $other = User::factory()->create();
    $this->actingAs($buyer, 'sanctum')
        ->postJson('/api/v1/products/'.$f['ev']->id.'/watchlist')
        ->assertCreated()->assertJsonPath('data.is_watchlisted', true);
    // detail now reports saved for this user
    $this->actingAs($buyer, 'sanctum')->getJson('/api/v1/products/'.$f['ev']->slug)
        ->assertOk()->assertJsonPath('data.is_watchlisted', true);
    $list = $this->actingAs($buyer, 'sanctum')->getJson('/api/v1/watchlist')->assertOk();
    expect(collect($list->json('data'))->pluck('title')->all())->toBe(['BYD EV']);
    expect($list->json('data.0.is_watchlisted'))->toBeTrue();
    expect($this->actingAs($other, 'sanctum')->getJson('/api/v1/watchlist')->json('data'))->toBe([]);
    $this->actingAs($buyer, 'sanctum')
        ->postJson('/api/v1/products/'.$f['ev']->id.'/watchlist')
        ->assertOk()->assertJsonPath('data.is_watchlisted', false);
    expect($buyer->watchlistProducts()->count())->toBe(0);
});

test('house tenure is inferred from Rent subcategory, required for Land, car fuel required, values nullified elsewhere', function () {
    Storage::fake('public');
    $f = api64Fixture();
    $payload = fn ($sub, $extra = []) => array_merge([
        'title' => 'Test Listing Title', 'subcategory_id' => $sub, 'price' => 1000,
        'condition' => 'used', 'location' => 'Addis Ababa',
        'images' => [UploadedFile::fake()->image('a.jpg')],
    ], $extra);
    // Rent subcategory already says the tenure (issue #68).
    $inferred = $this->actingAs($f['seller'], 'sanctum')->postJson('/api/v1/products', $payload($f['rent']->id))
        ->assertCreated();
    $inferred->assertJsonPath('data.tenure', 'rent');
    $land = Subcategory::create(['category_id' => $f['houses']->id, 'name' => 'Land', 'slug' => 'land-'.uniqid()]);
    $this->actingAs($f['seller'], 'sanctum')->postJson('/api/v1/products', $payload($land->id))
        ->assertUnprocessable()->assertJsonValidationErrors('tenure');
    $this->actingAs($f['seller'], 'sanctum')->postJson('/api/v1/products', $payload($f['carSub']->id))
        ->assertUnprocessable()->assertJsonValidationErrors('fuel_type');
    $ok = $this->actingAs($f['seller'], 'sanctum')->postJson('/api/v1/products', $payload($f['rent']->id, ['tenure' => 'rent', 'fuel_type' => 'ev']))
        ->assertCreated();
    $ok->assertJsonPath('data.tenure', 'rent')->assertJsonPath('data.fuel_type', null);
});

test('web watchlist page requires login and lists saved items', function () {
    $f = api64Fixture();
    $this->get('/user/watchlist')->assertRedirect('/login');
    \Spatie\Permission\Models\Role::create(['name' => 'user']);
    $buyer = User::factory()->create(['email_verified_at' => now()]);
    $buyer->assignRole('user');
    $buyer->watchlistProducts()->attach($f['houseRent']->id);
    $this->actingAs($buyer)->get('/user/watchlist')->assertOk()
        ->assertInertia(fn ($page) => $page->component('user/watchlist')->has('products', 1));
    $this->actingAs($buyer)->post('/products/'.$f['houseRent']->id.'/watchlist')->assertRedirect();
    expect($buyer->watchlistProducts()->count())->toBe(0);
});
