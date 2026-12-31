<?php

use App\Http\Controllers\Analytics\SalesAnalyticsController;
use App\Http\Controllers\HomeController;
use App\Http\Controllers\MasterAdmin\AdminHomeController;
use App\Http\Controllers\MasterAdmin\AdminPlatformController;
use App\Http\Controllers\Moderator\ModeratorController;
use App\Http\Controllers\Products\ProductController;
use App\Http\Controllers\User\WatchlistController;
use App\Http\Controllers\TestingAuthController;
use App\Http\Middleware\RoleMiddleware;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Route;

// Test-only web login for Playwright UI tests (issue #94).
// Local/testing only; 404 in production.
if (TestingAuthController::enabled()) {
    Route::get('testing/login/{role}', [TestingAuthController::class, 'login'])
        ->whereIn('role', ['user', 'seller2', 'moderator', 'admin'])
        ->name('testing.login');
}

// Root is the marketplace: anyone starts browsing listings at /,
// guests included. It is never behind auth or otp.verified, so
// there is no / to /login loop for any user state.
Route::get('/', [HomeController::class, 'index'])->name('home');

// Old /home links (shared, bookmarked, indexed) land on / with
// their query string intact.
Route::get('home/{query?}', function (Request $request) {
    $query = $request->getQueryString();

    return redirect()->to('/'.($query ? '?'.$query : ''), 301);
});

// Signed-in pages for every role. Suspended accounts can browse
// and use the watchlist; write routes carry not-suspended.
Route::middleware(['auth', 'otp.verified'])->group(function () {
    Route::get('user/watchlist', [WatchlistController::class, 'index'])->name('watchlist');
    Route::post('products/{product}/watchlist', [WatchlistController::class, 'toggle'])->name('products.watchlist');
    Route::get('user/sales-insights', [SalesAnalyticsController::class, 'index'])->name('sales-insights');

    Route::get('products/create', [ProductController::class, 'create'])->name('products.create');
    Route::get('products/{product}/posted', [ProductController::class, 'posted'])->name('products.posted');
    Route::get('products/{product}/edit', [ProductController::class, 'edit'])->name('products.edit');

    Route::middleware('not-suspended')->group(function () {
        Route::post('products', [ProductController::class, 'store'])->middleware('profile.complete')->name('products.store');
        Route::delete('products/{product}', [ProductController::class, 'destroy'])->name('products.destroy');
        Route::put('products/{product}', [ProductController::class, 'update'])->name('products.update');
        Route::post('products/{product}/mark-sold', [ProductController::class, 'markSold'])->name('products.mark-sold');
        Route::post('products/{product}/report', [ProductController::class, 'report'])->name('products.report');
        Route::post('users/{user}/report', [ProductController::class, 'reportSeller'])->name('users.report');
    });

    // Product subcategory routes
    Route::get('/{category}/{subcategory}/{id}', [ProductController::class, 'showSubcategory'])->where([
        'id' => '[0-9]+',
    ]);
});

// Public listing detail (issue #34): guests can open shared links.
// Canonical URL is /products/{title-slug}-{public_id}; legacy numeric
// and wrong-slug URLs 301 to it, deleted listings answer 410.
// Hidden or removed listings answer 404 except to owner and staff.
Route::get('products/{product}', [ProductController::class, 'show'])->name('products.show');

// Staff: moderation queue and archived ads. Moderators see
// archived metadata without poster contact details; admins see
// the full record. Permission checks live in the controllers.
Route::middleware(['auth', 'otp.verified', RoleMiddleware::class.':admin,moderator'])->group(function () {
    Route::get('moderation', [ModeratorController::class, 'queue'])->name('moderation');
    Route::get('archived-listings', [AdminHomeController::class, 'archivedListings'])->name('admin.archived-listings');

    Route::middleware('not-suspended')->group(function () {
        Route::patch('moderation/reports/{report}', [ModeratorController::class, 'updateReport'])->name('moderation.reports.update');
        Route::post('moderation/products/{product}/hide', [ModeratorController::class, 'hideProduct'])->name('moderation.products.hide');
        Route::post('moderation/products/{product}/remove', [ModeratorController::class, 'removeProduct'])->name('moderation.products.remove');
        Route::post('moderation/products/{product}/restore', [ModeratorController::class, 'restoreProduct'])->name('moderation.products.restore');
        Route::post('moderation/users/{user}/warn', [ModeratorController::class, 'warnUser'])->name('moderation.users.warn');
        Route::post('moderation/users/{user}/suspend', [ModeratorController::class, 'suspendUser'])->name('moderation.users.suspend');
        Route::post('moderation/users/{user}/unsuspend', [ModeratorController::class, 'unsuspendUser'])->name('moderation.users.unsuspend');
    });
});

Route::middleware(['auth', 'otp.verified', RoleMiddleware::class.':moderator,admin'])->group(function () {
    Route::get('moderator-dashboard', [ModeratorController::class, 'dashboard'])->name('moderator-dashboard');
});

// Admin only.
Route::middleware(['auth', 'otp.verified', RoleMiddleware::class.':admin'])->group(function () {
    Route::get('dashboard', [AdminHomeController::class, 'dashboard'])->name('dashboard');
    Route::get('users', [AdminHomeController::class, 'users'])->name('users');
    Route::get('admin/categories', [AdminPlatformController::class, 'categories'])->name('admin.categories');
    Route::get('admin/settings', [AdminPlatformController::class, 'settings'])->name('admin.settings');
    Route::get('admin/audit-logs', [AdminPlatformController::class, 'auditLogs'])->name('admin.audit-logs');

    Route::middleware('not-suspended')->group(function () {
        Route::post('/users', [AdminHomeController::class, 'store'])->name('users.store');
        Route::put('/users/{user}', [AdminHomeController::class, 'update'])->name('users.update');
        Route::delete('/users/{user}', [AdminHomeController::class, 'destroy'])->name('users.destroy');
        Route::post('/users/{id}/restore', [AdminHomeController::class, 'restoreUser'])->name('users.restore');
        Route::delete('/users/{id}/force', [AdminHomeController::class, 'forceDestroyUser'])->name('users.force-destroy');

        Route::post('admin/categories', [AdminPlatformController::class, 'storeCategory'])->name('admin.categories.store');
        Route::patch('admin/categories/{category}', [AdminPlatformController::class, 'updateCategory'])->name('admin.categories.update');
        Route::delete('admin/categories/{category}', [AdminPlatformController::class, 'destroyCategory'])->name('admin.categories.destroy');
        Route::post('admin/categories/{category}/subcategories', [AdminPlatformController::class, 'storeSubcategory'])->name('admin.subcategories.store');
        Route::patch('admin/subcategories/{subcategory}', [AdminPlatformController::class, 'updateSubcategory'])->name('admin.subcategories.update');
        Route::delete('admin/subcategories/{subcategory}', [AdminPlatformController::class, 'destroySubcategory'])->name('admin.subcategories.destroy');

        Route::put('admin/settings', [AdminPlatformController::class, 'updateSettings'])->name('admin.settings.update');
        Route::post('admin/announcements', [AdminPlatformController::class, 'storeAnnouncement'])->name('admin.announcements.store');
        Route::patch('admin/announcements/{announcement}', [AdminPlatformController::class, 'updateAnnouncement'])->name('admin.announcements.update');
        Route::delete('admin/announcements/{announcement}', [AdminPlatformController::class, 'destroyAnnouncement'])->name('admin.announcements.destroy');
        Route::post('admin/products/{product}/feature', [AdminPlatformController::class, 'featureProduct'])->name('admin.products.feature');
    });
});

require __DIR__.'/settings.php';
require __DIR__.'/auth.php';
