<?php

use App\Models\AuditLog;
use App\Models\Category;
use App\Models\Product;
use App\Models\Subcategory;
use App\Models\User;
use Database\Seeders\RoleSeeder;
use Illuminate\Support\Facades\Storage;

/**
 * Issue #92: an admin can delete another seller ad from web
 * detail and through the API. Moderators, regular users and
 * guests cannot. Owner delete is unchanged. Admin deletes are
 * soft deletes, the URL answers 410, and an audit row is written.
 */

function adminDeleteFixture(): array
{
    Storage::fake('public');
    config(['scout.driver' => 'database', 'filesystems.image_disk' => 'public']);
    (new RoleSeeder)->run();

    $make = function (string $role, array $attrs = []) {
        $user = User::factory()->create($attrs);
        $user->forceFill(['email_verified_at' => now(), 'phone_verified_at' => now()])->save();
        $user->syncRoles([$role]);

        return $user;
    };

    $admin = $make('admin', ['name' => 'Admin One']);
    $moderator = $make('moderator', ['name' => 'Mod One']);
    $seller = $make('user', ['name' => 'Seller One', 'phone_number' => '+2519'.random_int(10000000, 99999999)]);
    $buyer = $make('user', ['name' => 'Buyer One']);

    $category = Category::create(['name' => 'Electronics', 'slug' => 'electronics-'.uniqid(), 'is_active' => true, 'position' => 1]);
    $subcategory = Subcategory::create(['category_id' => $category->id, 'name' => 'Phones', 'slug' => 'phones-'.uniqid()]);

    $makeListing = fn (User $owner, string $title) => Product::create([
        'user_id' => $owner->id,
        'subcategory_id' => $subcategory->id,
        'title' => $title,
        'brand' => 'Samsung',
        'price' => 10000,
        'location' => 'Addis Ababa',
        'description' => 'Good phone.',
        'is_active' => true,
    ]);

    $listing = $makeListing($seller, 'Admin Delete Test Phone');

    return compact('admin', 'moderator', 'seller', 'buyer', 'subcategory', 'listing', 'makeListing');
}

test('detail can_admin_delete is true only for an admin viewing another seller ad', function () {
    $f = adminDeleteFixture();

    $this->actingAs($f['admin'])->get($f['listing']->url)
        ->assertOk()
        ->assertInertia(fn ($page) => $page
            ->component('Products/ProductDetails')
            ->where('product.is_owner', false)
            ->where('product.can_admin_delete', true));

    foreach (['moderator', 'buyer', 'seller'] as $actor) {
        $this->actingAs($f[$actor])->get($f['listing']->url)
            ->assertOk()
            ->assertInertia(fn ($page) => $page->where('product.can_admin_delete', false));
    }

    // An admin viewing their own ad gets the owner actions, not a
    // duplicate admin delete.
    $own = ($f['makeListing'])($f['admin'], 'Admin Own Phone');
    $this->actingAs($f['admin'])->get($own->url)
        ->assertOk()
        ->assertInertia(fn ($page) => $page
            ->where('product.is_owner', true)
            ->where('product.can_admin_delete', false));

    auth()->logout();
    $this->get($f['listing']->url)
        ->assertOk()
        ->assertInertia(fn ($page) => $page->where('product.can_admin_delete', false));
});

test('admin deletes another seller ad on web, soft deleted, 410 after, audit row, home redirect with flash', function () {
    $f = adminDeleteFixture();
    $url = $f['listing']->url;
    $publicId = $f['listing']->public_id;

    $this->actingAs($f['admin'])
        ->delete('/products/'.$f['listing']->slug)
        ->assertRedirect('/')
        ->assertSessionHas('success', 'Listing deleted');

    expect(Product::find($f['listing']->id))->toBeNull()
        ->and(Product::withTrashed()->find($f['listing']->id)->deleted_at)->not->toBeNull()
        ->and(Product::withTrashed()->find($f['listing']->id)->public_id)->toBe($publicId);

    $audit = AuditLog::where('action', 'listing.deleted')->sole();
    expect($audit->actor_id)->toBe($f['admin']->id)
        ->and($audit->subject_type)->toBe('Product')
        ->and($audit->subject_id)->toBe($f['listing']->id)
        ->and($audit->metadata['title'])->toBe('Admin Delete Test Phone')
        ->and($audit->metadata['owner_id'])->toBe($f['seller']->id)
        ->and($audit->metadata['admin'])->toBeTrue();

    $this->get($url)->assertStatus(410);
});

test('moderator and regular user cannot delete another seller ad on web, guest is blocked', function () {
    $f = adminDeleteFixture();

    $this->actingAs($f['moderator'])
        ->delete('/products/'.$f['listing']->slug)
        ->assertForbidden();
    $this->actingAs($f['buyer'])
        ->delete('/products/'.$f['listing']->slug)
        ->assertForbidden();

    auth()->logout();
    $this->delete('/products/'.$f['listing']->slug)->assertRedirect('/login');

    expect($f['listing']->fresh()->deleted_at)->toBeNull()
        ->and(AuditLog::where('action', 'listing.deleted')->count())->toBe(0);
});

test('owner still deletes own ad on web and lands on sales insights', function () {
    $f = adminDeleteFixture();

    $this->actingAs($f['seller'])
        ->delete('/products/'.$f['listing']->slug)
        ->assertRedirect('/user/sales-insights')
        ->assertSessionHas('success', 'Listing deleted.');

    expect(Product::find($f['listing']->id))->toBeNull()
        ->and(Product::withTrashed()->find($f['listing']->id)->deleted_at)->not->toBeNull()
        ->and(AuditLog::where('action', 'listing.deleted')->count())->toBe(0);
});

test('admin deletes another seller ad through the api with an audit row', function () {
    $f = adminDeleteFixture();
    $token = $f['admin']->createToken('api')->plainTextToken;

    $this->withToken($token)
        ->deleteJson('/api/v1/products/'.$f['listing']->id)
        ->assertOk()
        ->assertJsonPath('message', 'Listing deleted.');

    expect(Product::find($f['listing']->id))->toBeNull()
        ->and(Product::withTrashed()->find($f['listing']->id)->deleted_at)->not->toBeNull();

    $audit = AuditLog::where('action', 'listing.deleted')->sole();
    expect($audit->actor_id)->toBe($f['admin']->id)
        ->and($audit->subject_id)->toBe($f['listing']->id)
        ->and($audit->metadata['owner_id'])->toBe($f['seller']->id)
        ->and($audit->metadata['admin'])->toBeTrue();

    $this->getJson('/api/v1/products/'.$f['listing']->slug)->assertStatus(410);
});

test('moderator and regular user get 403 deleting another seller ad through the api, guest gets 401', function () {
    $f = adminDeleteFixture();

    $this->withToken($f['moderator']->createToken('api')->plainTextToken)
        ->deleteJson('/api/v1/products/'.$f['listing']->id)
        ->assertForbidden();

    auth()->forgetGuards();
    $this->withToken($f['buyer']->createToken('api')->plainTextToken)
        ->deleteJson('/api/v1/products/'.$f['listing']->id)
        ->assertForbidden();

    // Clear the previous actor token header, otherwise Laravel
    // reuses it for the guest request.
    auth()->forgetGuards();
    Closure::bind(function () {
        $this->defaultHeaders = [];
    }, $this, get_class($this))();
    $this->deleteJson('/api/v1/products/'.$f['listing']->id)->assertUnauthorized();

    expect($f['listing']->fresh()->deleted_at)->toBeNull()
        ->and(AuditLog::where('action', 'listing.deleted')->count())->toBe(0);
});

test('owner still deletes own ad through the api', function () {
    $f = adminDeleteFixture();
    $token = $f['seller']->createToken('api')->plainTextToken;

    $this->withToken($token)
        ->deleteJson('/api/v1/products/'.$f['listing']->id)
        ->assertOk()
        ->assertJsonPath('message', 'Listing deleted.');

    expect(Product::find($f['listing']->id))->toBeNull()
        ->and(AuditLog::where('action', 'listing.deleted')->count())->toBe(0);
});
