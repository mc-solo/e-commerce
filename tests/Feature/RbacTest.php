<?php

use App\Models\ArchivedListing;
use App\Models\AuditLog;
use App\Models\Category;
use App\Models\Product;
use App\Models\Report;
use App\Models\Subcategory;
use App\Models\User;
use App\Support\Rbac;
use Database\Seeders\RoleSeeder;
use Illuminate\Support\Facades\Storage;
use Spatie\Permission\Models\Role;

/**
 * RBAC matrix for issue #71: user, moderator and admin access
 * across the API and web, suspension behaviour, archived
 * contact stripping, audit entries and the auth payload.
 */

function rbacFixture(): array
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

    $admin = $make('admin', ['name' => 'Admin One', 'email' => 'admin-one@example.com']);
    $moderator = $make('moderator', ['name' => 'Mod One', 'email' => 'mod-one@example.com']);
    $seller = $make('user', ['name' => 'Seller One', 'email' => 'seller-one@example.com', 'phone_number' => '+251911222333']);
    $buyer = $make('user', ['name' => 'Buyer One', 'email' => 'buyer-one@example.com']);

    $category = Category::create(['name' => 'Electronics', 'slug' => 'electronics-'.uniqid(), 'is_active' => true, 'position' => 1]);
    $subcategory = Subcategory::create(['category_id' => $category->id, 'name' => 'Phones', 'slug' => 'phones-'.uniqid()]);

    $listing = Product::create([
        'user_id' => $seller->id,
        'subcategory_id' => $subcategory->id,
        'title' => 'RBAC Test Phone',
        'brand' => 'Samsung',
        'price' => 10000,
        'condition' => 'used',
        'location' => 'Addis Ababa',
        'description' => 'Good phone.',
        'is_active' => true,
    ]);

    ArchivedListing::create([
        'public_id' => 'arch1234',
        'poster_name' => 'Seller One',
        'poster_phone' => '+251911222333',
        'poster_email' => 'seller-one@example.com',
        'poster_telegram_username' => 'seller_one',
        'title' => 'Archived Phone',
        'category_name' => 'Electronics',
        'price' => 5000,
        'removed_at' => now(),
    ]);

    return compact('admin', 'moderator', 'seller', 'buyer', 'category', 'subcategory', 'listing');
}

/**
 * Reset auth guards and default headers between actors in one
 * test, otherwise Laravel reuses the first authenticated user
 * for later token requests.
 */
function rbacReset($test): void
{
    auth()->forgetGuards();
    Closure::bind(function () {
        $this->defaultHeaders = [];
    }, $test, get_class($test))();
}

function rbacToken($test, User $user): string
{
    rbacReset($test);

    return $user->createToken('test')->plainTextToken;
}

function rbacUseToken($test, string $token)
{
    rbacReset($test);

    return $test->withToken($token);
}

test('auth payload carries role roles permissions and suspension state', function () {
    $f = rbacFixture();

    $this->withToken(rbacToken($this, $f['moderator']))
        ->getJson('/api/v1/auth/me')
        ->assertOk()
        ->assertJsonPath('data.role', 'moderator')
        ->assertJsonPath('data.roles', ['moderator'])
        ->assertJsonPath('data.is_suspended', false)
        ->assertJsonPath('data.suspension_reason', null)
        ->assertJsonPath('data.warning_count', 0)
        ->assertJsonFragment(['reports.review'])
        ->assertJsonMissing(['analytics.view']);

    rbacReset($this);
    $me = $this->withToken(rbacToken($this, $f['admin']))
        ->getJson('/api/v1/auth/me')->assertOk();
    expect($me->json('data.role'))->toBe('admin')
        ->and($me->json('data.permissions'))->toContain('users.manage-roles', 'audit.view');
});

test('regular user cannot reach staff or admin endpoints', function () {
    $f = rbacFixture();
    $token = rbacToken($this, $f['buyer']);

    foreach ([
        '/api/v1/admin/archived-listings',
        '/api/v1/moderation/reports',
        '/api/v1/moderation/users',
        '/api/v1/admin/users',
        '/api/v1/admin/settings',
        '/api/v1/admin/announcements',
        '/api/v1/admin/analytics',
        '/api/v1/admin/audit-logs',
    ] as $url) {
        rbacUseToken($this, $token)->getJson($url)->assertForbidden();
    }

    rbacUseToken($this, $token)->postJson('/api/v1/admin/categories', ['name' => 'Nope'])->assertForbidden();
    rbacUseToken($this, $token)->putJson('/api/v1/admin/settings', ['settings' => ['x' => 1]])->assertForbidden();
    rbacUseToken($this, $token)->postJson("/api/v1/moderation/products/{$f['listing']->id}/hide", ['reason' => 'x'])->assertForbidden();
    rbacUseToken($this, $token)->postJson("/api/v1/admin/products/{$f['listing']->id}/feature", ['featured' => true])->assertForbidden();
    rbacUseToken($this, $token)->deleteJson("/api/v1/admin/products/{$f['listing']->id}/force")->assertForbidden();

    $this->actingAs($f['buyer'])->get('/archived-listings')->assertForbidden();
    $this->actingAs($f['buyer'])->get('/moderation')->assertForbidden();
    $this->actingAs($f['buyer'])->get('/dashboard')->assertForbidden();
    $this->actingAs($f['buyer'])->get('/admin/categories')->assertForbidden();
    $this->actingAs($f['buyer'])->get('/admin/settings')->assertForbidden();
    $this->actingAs($f['buyer'])->get('/admin/audit-logs')->assertForbidden();
    $this->actingAs($f['buyer'])->get('/users')->assertForbidden();
});

test('moderator hides removes and restores listings with reason and audit', function () {
    $f = rbacFixture();
    $token = rbacToken($this, $f['moderator']);
    $id = $f['listing']->id;

    rbacUseToken($this, $token)->postJson("/api/v1/moderation/products/{$id}/hide", [])
        ->assertUnprocessable();

    rbacUseToken($this, $token)->postJson("/api/v1/moderation/products/{$id}/hide", ['reason' => 'Misleading photos'])
        ->assertOk()->assertJsonPath('data.moderation_status', 'hidden');
    expect($f['listing']->fresh()->moderation_status)->toBe('hidden');

    // Hidden listing leaves browse and detail for others, owner still sees it.
    rbacReset($this);
    $this->getJson('/api/v1/products')->assertOk()->assertJsonMissing(['title' => 'RBAC Test Phone']);
    $this->getJson('/api/v1/products/'.$f['listing']->slug)->assertNotFound();
    $this->withToken(rbacToken($this, $f['seller']))
        ->getJson('/api/v1/products/'.$f['listing']->slug)
        ->assertOk()->assertJsonPath('data.moderation_status', 'hidden')
        ->assertJsonPath('data.moderation_reason', 'Misleading photos');

    rbacUseToken($this, $token)->postJson("/api/v1/moderation/products/{$id}/restore", [])
        ->assertOk()->assertJsonPath('data.moderation_status', 'visible');

    rbacUseToken($this, $token)->postJson("/api/v1/moderation/products/{$id}/remove", ['reason' => 'Prohibited item'])
        ->assertOk()->assertJsonPath('data.moderation_status', 'removed');
    expect($f['listing']->fresh()->trashed())->toBeFalse();

    expect(AuditLog::where('actor_id', $f['moderator']->id)->pluck('action')->all())
        ->toContain('listing.hidden', 'listing.restored', 'listing.removed');
});

test('moderator warns suspends and unsuspends regular users only', function () {
    $f = rbacFixture();
    $token = rbacToken($this, $f['moderator']);

    rbacUseToken($this, $token)->postJson("/api/v1/moderation/users/{$f['seller']->id}/warn", ['reason' => 'First warning'])
        ->assertOk()->assertJsonPath('data.warning_count', 1);

    // Cannot act on a moderator or an admin.
    $otherMod = User::factory()->create();
    $otherMod->syncRoles(['moderator']);
    rbacUseToken($this, $token)->postJson("/api/v1/moderation/users/{$otherMod->id}/warn", ['reason' => 'x'])->assertForbidden();
    rbacUseToken($this, $token)->postJson("/api/v1/moderation/users/{$f['admin']->id}/suspend", ['reason' => 'x'])->assertForbidden();
    rbacUseToken($this, $token)->postJson("/api/v1/moderation/users/{$f['moderator']->id}/suspend", ['reason' => 'x'])->assertForbidden();

    // Moderation user list shows regular users only.
    $list = rbacUseToken($this, $token)->getJson('/api/v1/moderation/users')->assertOk();
    $roles = collect($list->json('data'))->pluck('role')->unique()->all();
    expect($roles)->toBe(['user']);

    rbacUseToken($this, $token)->postJson("/api/v1/moderation/users/{$f['seller']->id}/suspend", ['reason' => 'Repeated spam'])
        ->assertOk()->assertJsonPath('data.is_suspended', true);
    expect($f['seller']->fresh()->isSuspended())->toBeTrue();

    rbacUseToken($this, $token)->postJson("/api/v1/moderation/users/{$f['seller']->id}/unsuspend")
        ->assertOk()->assertJsonPath('data.is_suspended', false);

    expect(AuditLog::pluck('action')->all())->toContain('user.warned', 'user.suspended', 'user.unsuspended');
});

test('moderator cannot use admin powers', function () {
    $f = rbacFixture();
    $token = rbacToken($this, $f['moderator']);

    rbacUseToken($this, $token)->getJson('/api/v1/admin/analytics')->assertForbidden();
    rbacUseToken($this, $token)->getJson('/api/v1/admin/audit-logs')->assertForbidden();
    rbacUseToken($this, $token)->getJson('/api/v1/admin/settings')->assertForbidden();
    rbacUseToken($this, $token)->putJson('/api/v1/admin/settings', ['settings' => ['x' => 1]])->assertForbidden();
    rbacUseToken($this, $token)->postJson('/api/v1/admin/categories', ['name' => 'Nope'])->assertForbidden();
    rbacUseToken($this, $token)->postJson('/api/v1/admin/users', [
        'name' => 'New Mod', 'email' => 'new-mod@example.com', 'password' => 'password123', 'role' => 'moderator',
    ])->assertForbidden();
    rbacUseToken($this, $token)->patchJson("/api/v1/admin/users/{$f['seller']->id}/role", ['role' => 'moderator'])->assertForbidden();
    rbacUseToken($this, $token)->deleteJson("/api/v1/admin/users/{$f['seller']->id}")->assertForbidden();
    rbacUseToken($this, $token)->deleteJson("/api/v1/admin/products/{$f['listing']->id}/force")->assertForbidden();
    rbacUseToken($this, $token)->postJson("/api/v1/admin/products/{$f['listing']->id}/feature", ['featured' => true])->assertForbidden();
    rbacUseToken($this, $token)->postJson('/api/v1/admin/announcements', ['title' => 'Hi', 'body' => 'There'])->assertForbidden();

    $this->actingAs($f['moderator'])->get('/dashboard')->assertForbidden();
    $this->actingAs($f['moderator'])->get('/admin/settings')->assertForbidden();
    $this->actingAs($f['moderator'])->get('/moderation')->assertOk();
    $this->actingAs($f['moderator'])->get('/moderator-dashboard')->assertOk();
});

test('archived listings strip contact for moderator and keep it for admin', function () {
    $f = rbacFixture();

    $mod = $this->withToken(rbacToken($this, $f['moderator']))
        ->getJson('/api/v1/admin/archived-listings')->assertOk();
    expect($mod->json('data.0.poster_name'))->toBe('Seller One')
        ->and($mod->json('data.0.poster_phone'))->toBeNull()
        ->and($mod->json('data.0.poster_email'))->toBeNull()
        ->and($mod->json('data.0.poster_telegram_username'))->toBeNull();

    $admin = $this->withToken(rbacToken($this, $f['admin']))
        ->getJson('/api/v1/admin/archived-listings')->assertOk();
    expect($admin->json('data.0.poster_phone'))->toBe('+251911222333')
        ->and($admin->json('data.0.poster_email'))->toBe('seller-one@example.com');

    $this->actingAs($f['moderator'])->get('/archived-listings')
        ->assertOk()
        ->assertInertia(fn ($page) => $page->where('can_view_contact', false)
            ->where('archived.data.0.poster_phone', null));
});

test('admin manages users roles categories settings announcements and featured', function () {
    $f = rbacFixture();
    $token = rbacToken($this, $f['admin']);

    $created = rbacUseToken($this, $token)->postJson('/api/v1/admin/users', [
        'name' => 'New Mod', 'email' => 'new-mod@example.com',
        'phone_number' => '0911 000 999', 'password' => 'password123', 'role' => 'moderator',
    ])->assertCreated();
    $newModId = $created->json('data.id');
    expect($created->json('data.role'))->toBe('moderator');

    rbacUseToken($this, $token)->patchJson("/api/v1/admin/users/{$newModId}/role", ['role' => 'admin'])
        ->assertOk()->assertJsonPath('data.role', 'admin');
    rbacUseToken($this, $token)->patchJson("/api/v1/admin/users/{$newModId}/role", ['role' => 'user'])
        ->assertOk()->assertJsonPath('data.role', 'user');

    // Last admin cannot be demoted or deleted.
    rbacUseToken($this, $token)->patchJson("/api/v1/admin/users/{$f['admin']->id}/role", ['role' => 'user'])
        ->assertUnprocessable();
    rbacUseToken($this, $token)->deleteJson("/api/v1/admin/users/{$f['admin']->id}")->assertUnprocessable();

    // Soft delete, restore, permanent delete.
    rbacUseToken($this, $token)->deleteJson("/api/v1/admin/users/{$newModId}")->assertOk();
    expect(User::withTrashed()->find($newModId)->trashed())->toBeTrue();
    rbacUseToken($this, $token)->postJson("/api/v1/admin/users/{$newModId}/restore")->assertOk();
    expect(User::find($newModId))->not->toBeNull();
    rbacUseToken($this, $token)->deleteJson("/api/v1/admin/users/{$newModId}/force")->assertOk();
    expect(User::withTrashed()->find($newModId))->toBeNull();

    // Categories and subcategories, delete blocked with listings.
    $cat = rbacUseToken($this, $token)->postJson('/api/v1/admin/categories', ['name' => 'Vehicles'])
        ->assertCreated();
    $catId = $cat->json('data.id');
    $sub = rbacUseToken($this, $token)->postJson("/api/v1/admin/categories/{$catId}/subcategories", ['name' => 'Cars'])
        ->assertCreated();
    $subId = $sub->json('data.id');
    rbacUseToken($this, $token)->patchJson("/api/v1/admin/categories/{$catId}", ['name' => 'Vehicles and Parts'])->assertOk();
    rbacUseToken($this, $token)->patchJson("/api/v1/admin/subcategories/{$subId}", ['name' => 'Cars and Trucks'])->assertOk();
    rbacUseToken($this, $token)->deleteJson("/api/v1/admin/categories/{$f['category']->id}")->assertUnprocessable();
    rbacUseToken($this, $token)->deleteJson("/api/v1/admin/subcategories/{$subId}")->assertOk();
    rbacUseToken($this, $token)->deleteJson("/api/v1/admin/categories/{$catId}")->assertOk();

    // Settings round trip.
    rbacUseToken($this, $token)->putJson('/api/v1/admin/settings', [
        'settings' => ['site.notice' => 'Hello', 'posting.enabled' => true],
    ])->assertOk();
    $settings = rbacUseToken($this, $token)->getJson('/api/v1/admin/settings')->assertOk()->json('data.settings');
    expect($settings['site.notice'])->toBe('Hello')
        ->and($settings['posting.enabled'])->toBeTrue();

    // Announcements: public sees active only.
    $ann = rbacUseToken($this, $token)->postJson('/api/v1/admin/announcements', [
        'title' => 'Welcome', 'body' => 'Buy and sell.', 'is_active' => true,
    ])->assertCreated();
    $annId = $ann->json('data.id');
    rbacUseToken($this, $token)->postJson('/api/v1/admin/announcements', [
        'title' => 'Hidden', 'body' => 'Draft.', 'is_active' => false,
    ])->assertCreated();
    rbacReset($this);
    $public = $this->getJson('/api/v1/announcements')->assertOk();
    expect(collect($public->json('data'))->pluck('title')->all())->toBe(['Welcome']);
    rbacUseToken($this, $token)->patchJson("/api/v1/admin/announcements/{$annId}", ['title' => 'Welcome all'])
        ->assertOk()->assertJsonPath('data.title', 'Welcome all');
    rbacUseToken($this, $token)->deleteJson("/api/v1/admin/announcements/{$annId}")->assertOk();

    // Featured listing sorts first and is exposed.
    rbacUseToken($this, $token)->postJson("/api/v1/admin/products/{$f['listing']->id}/feature", ['featured' => true])
        ->assertOk()->assertJsonPath('data.is_featured', true);

    // Audit log has the actions and filters.
    $logs = rbacUseToken($this, $token)->getJson('/api/v1/admin/audit-logs?action=user.created')->assertOk();
    expect(collect($logs->json('data'))->pluck('action')->unique()->all())->toBe(['user.created']);
    expect(AuditLog::pluck('action')->all())->toContain(
        'user.role_changed', 'user.deleted', 'user.restored', 'user.force_deleted',
        'category.created', 'settings.updated', 'announcement.created', 'listing.featured'
    );

    $this->actingAs($f['admin'])->get('/dashboard')->assertOk();
    $this->actingAs($f['admin'])->get('/users')->assertOk();
    $this->actingAs($f['admin'])->get('/admin/categories')->assertOk();
    $this->actingAs($f['admin'])->get('/admin/settings')->assertOk();
    $this->actingAs($f['admin'])->get('/admin/audit-logs')->assertOk();
});

test('admin analytics are real counts with no invented money', function () {
    $f = rbacFixture();
    Report::create([
        'reporter_id' => $f['buyer']->id,
        'product_id' => $f['listing']->id,
        'reported_user_id' => $f['seller']->id,
        'reason' => 'Spam',
        'status' => 'open',
    ]);
    $f['buyer']->watchlistProducts()->attach($f['listing']->id);

    $response = $this->withToken(rbacToken($this, $f['admin']))
        ->getJson('/api/v1/admin/analytics')->assertOk();

    $data = $response->json('data');
    expect($data['users']['total'])->toBe(4)
        ->and($data['users']['by_role'])->toBe(['admin' => 1, 'moderator' => 1, 'user' => 2])
        ->and($data['listings']['total'])->toBe(1)
        ->and($data['listings']['active'])->toBe(1)
        ->and($data['reports']['open'])->toBe(1)
        ->and($data['watchlist_saves'])->toBe(1)
        ->and($data['archived_listings'])->toBe(1)
        ->and($data['top_categories'][0]['category'])->toBe('Electronics')
        ->and($data)->not->toHaveKeys(['revenue', 'orders']);
});

test('reports can be created and self reports are rejected', function () {
    $f = rbacFixture();
    $buyerToken = rbacToken($this, $f['buyer']);
    $sellerToken = rbacToken($this, $f['seller']);

    rbacUseToken($this, $buyerToken)->postJson("/api/v1/products/{$f['listing']->id}/report", [
        'reason' => 'Scam', 'details' => 'Asked for advance payment.',
    ])->assertCreated()->assertJsonPath('data.status', 'open');

    rbacUseToken($this, $buyerToken)->postJson("/api/v1/users/{$f['seller']->id}/report", [
        'reason' => 'Rude messages',
    ])->assertCreated();

    rbacUseToken($this, $sellerToken)->postJson("/api/v1/products/{$f['listing']->id}/report", ['reason' => 'Mine'])
        ->assertUnprocessable();
    rbacUseToken($this, $buyerToken)->postJson("/api/v1/users/{$f['buyer']->id}/report", ['reason' => 'Me'])
        ->assertUnprocessable();
    rbacUseToken($this, $buyerToken)->postJson("/api/v1/products/{$f['listing']->id}/report", [])
        ->assertUnprocessable();

    // Moderator reviews the queue.
    $modToken = rbacToken($this, $f['moderator']);
    $queue = rbacUseToken($this, $modToken)->getJson('/api/v1/moderation/reports?status=open')->assertOk();
    expect($queue->json('meta.total'))->toBe(2);
    $reportId = $queue->json('data.0.id');
    rbacUseToken($this, $modToken)->patchJson("/api/v1/moderation/reports/{$reportId}", [
        'status' => 'resolved', 'resolution' => 'Listing checked.',
    ])->assertOk()->assertJsonPath('data.status', 'resolved');
    expect(AuditLog::where('action', 'report.reviewed')->exists())->toBeTrue();
});

test('mark sold and delete are own listing only and sold leaves browse', function () {
    $f = rbacFixture();
    $sellerToken = rbacToken($this, $f['seller']);
    $buyerToken = rbacToken($this, $f['buyer']);
    $id = $f['listing']->id;

    rbacUseToken($this, $buyerToken)->postJson("/api/v1/products/{$id}/mark-sold")->assertForbidden();
    rbacUseToken($this, $buyerToken)->deleteJson("/api/v1/products/{$id}")->assertForbidden();
    // Staff do not delete other listings through the owner endpoint.
    $this->withToken(rbacToken($this, $f['moderator']))->deleteJson("/api/v1/products/{$id}")->assertForbidden();

    rbacUseToken($this, $sellerToken)->postJson("/api/v1/products/{$id}/mark-sold")
        ->assertOk()->assertJsonPath('data.is_sold', true);
    rbacReset($this);
    $this->getJson('/api/v1/products')->assertOk()->assertJsonMissing(['title' => 'RBAC Test Phone']);
    // Sold detail stays public with sold state exposed.
    $this->getJson('/api/v1/products/'.$f['listing']->slug)
        ->assertOk()->assertJsonPath('data.is_sold', true);

    rbacUseToken($this, $sellerToken)->deleteJson("/api/v1/products/{$id}")->assertOk();
    expect($f['listing']->fresh()->trashed())->toBeTrue();

    // Admin restores from trash, then force deletes.
    $adminToken = rbacToken($this, $f['admin']);
    rbacUseToken($this, $adminToken)->postJson("/api/v1/admin/products/{$id}/restore")->assertOk();
    expect($f['listing']->fresh()->trashed())->toBeFalse();
    rbacUseToken($this, $adminToken)->deleteJson("/api/v1/admin/products/{$id}/force")->assertOk();
    expect(Product::withTrashed()->find($id))->toBeNull();
    expect(AuditLog::pluck('action')->all())->toContain('listing.restored_from_trash', 'listing.force_deleted');
});

test('suspension blocks writes but allows browse and watchlist and revokes tokens', function () {
    $f = rbacFixture();
    $sellerToken = rbacToken($this, $f['seller']);

    $this->withToken(rbacToken($this, $f['moderator']))
        ->postJson("/api/v1/moderation/users/{$f['seller']->id}/suspend", ['reason' => 'Spam'])
        ->assertOk();

    // Existing token was revoked on suspend.
    rbacUseToken($this, $sellerToken)->getJson('/api/v1/auth/me')->assertUnauthorized();

    // Signing in again with Telegram still works and the payload
    // shows the suspension. A fresh Sanctum token stands in for
    // the Telegram sign-in here.
    $token = $f['seller']->fresh()->createToken('api')->plainTextToken;
    rbacReset($this);
    $me = $this->withToken($token)->getJson('/api/v1/auth/me')->assertOk();
    expect($me->json('data.is_suspended'))->toBeTrue()
        ->and($me->json('data.suspension_reason'))->toBe('Spam');

    // Browse and watchlist still work.
    rbacReset($this);
    $this->getJson('/api/v1/products')->assertOk();
    rbacUseToken($this, $token)->getJson('/api/v1/watchlist')->assertOk();
    $other = Product::create([
        'user_id' => $f['buyer']->id,
        'subcategory_id' => $f['subcategory']->id,
        'title' => 'Buyer Listing', 'price' => 100, 'condition' => 'used',
        'location' => 'Addis Ababa', 'is_active' => true,
    ]);
    rbacUseToken($this, $token)->postJson("/api/v1/products/{$other->id}/watchlist")->assertCreated();

    // Writes are blocked with 403.
    rbacUseToken($this, $token)->patchJson('/api/v1/auth/profile', ['name' => 'New Name'])->assertForbidden();
    rbacUseToken($this, $token)->postJson("/api/v1/products/{$other->id}/report", ['reason' => 'Spam'])->assertForbidden();
    rbacUseToken($this, $token)->postJson("/api/v1/products/{$f['listing']->id}/mark-sold")->assertForbidden();
    rbacUseToken($this, $token)->deleteJson("/api/v1/products/{$f['listing']->id}")->assertForbidden();
    rbacUseToken($this, $token)->postJson('/api/v1/products', [])->assertForbidden();

    // Web: browse works, write redirects back with an error.
    $this->actingAs($f['seller']->fresh())->get('/')->assertOk();
    $this->actingAs($f['seller']->fresh())
        ->from('/user/sales-insights')
        ->post("/products/{$f['listing']->id}/mark-sold")
        ->assertRedirect('/user/sales-insights')
        ->assertSessionHas('error');
    expect($f['listing']->fresh()->sold_at)->toBeNull();

    // Logout still works while suspended.
    rbacUseToken($this, $token)->postJson('/api/v1/auth/logout')->assertOk();
});

test('legacy master_admin role counts as admin everywhere', function () {
    $f = rbacFixture();
    $legacyRole = Role::firstOrCreate(['name' => 'master_admin']);
    $legacy = User::factory()->create();
    $legacy->forceFill(['email_verified_at' => now(), 'phone_verified_at' => now()])->save();
    $legacy->syncRoles([$legacyRole]);

    expect($legacy->primaryRole())->toBe('admin')
        ->and($legacy->isAdmin())->toBeTrue()
        ->and($legacy->canDo('analytics.view'))->toBeTrue();

    $this->withToken(rbacToken($this, $legacy))->getJson('/api/v1/admin/analytics')->assertOk();
    $this->actingAs($legacy)->get('/dashboard')->assertOk();
    $this->withToken(rbacToken($this, $legacy))->getJson('/api/v1/auth/me')
        ->assertOk()->assertJsonPath('data.role', 'admin')->assertJsonPath('data.roles', ['admin']);
});

test('role seeder creates the three roles with synced permissions', function () {
    (new RoleSeeder)->run();
    (new RoleSeeder)->run();

    expect(Role::whereIn('name', Rbac::ROLES)->count())->toBe(3);
    $admin = Role::findByName('admin');
    $moderator = Role::findByName('moderator');
    $user = Role::findByName('user');
    expect($admin->permissions->pluck('name')->all())->toContain('audit.view', 'reports.review', 'listings.create')
        ->and($moderator->permissions->pluck('name')->all())->toContain('listings.moderate')
        ->and($moderator->permissions->pluck('name')->all())->not->toContain('analytics.view')
        ->and($user->permissions->pluck('name')->all())->toContain('reports.create')
        ->and($user->permissions->pluck('name')->all())->not->toContain('listings.moderate');
});

test('sales insights shows real own metrics and no mock money', function () {
    $f = rbacFixture();
    $f['buyer']->watchlistProducts()->attach($f['listing']->id);
    Report::create([
        'reporter_id' => $f['buyer']->id,
        'product_id' => $f['listing']->id,
        'reported_user_id' => $f['seller']->id,
        'reason' => 'Spam',
        'status' => 'open',
    ]);

    $this->actingAs($f['seller'])->get('/user/sales-insights')
        ->assertOk()
        ->assertInertia(fn ($page) => $page
            ->component('user/sales-insights')
            ->where('metrics.active', 1)
            ->where('metrics.sold', 0)
            ->where('metrics.watchlist_saves_received', 1)
            ->where('metrics.reports_on_own_listings', 1));
});


test('my products returns own sold and hidden listings only', function () {
    $f = rbacFixture();
    $f['listing']->update(['sold_at' => now()]);
    $hidden = Product::factory()->create(['user_id' => $f['seller']->id, 'moderation_status' => 'hidden', 'moderation_reason' => 'Check photos']);

    $this->withToken(rbacToken($this, $f['seller']))->getJson('/api/v1/my/products')
        ->assertOk()->assertJsonPath('meta.total', 2)
        ->assertJsonFragment(['id' => $hidden->id, 'moderation_status' => 'hidden']);
    $this->withToken(rbacToken($this, $f['buyer']))->getJson('/api/v1/my/products')
        ->assertOk()->assertJsonPath('meta.total', 0);
});

test('admin categories list is admin only', function () {
    $f = rbacFixture();
    $this->withToken(rbacToken($this, $f['admin']))->getJson('/api/v1/admin/categories')->assertOk();
    $this->withToken(rbacToken($this, $f['moderator']))->getJson('/api/v1/admin/categories')->assertForbidden();
    $this->withToken(rbacToken($this, $f['buyer']))->getJson('/api/v1/admin/categories')->assertForbidden();
});
