<?php

use App\Http\Controllers\Analytics\SalesAnalyticsController;
use App\Http\Controllers\MasterAdmin\AdminHomeController;
use App\Http\Controllers\HomeController;
use App\Http\Controllers\Moderator\ModeratorController;
use Illuminate\Support\Facades\Route;
use App\Http\Controllers\Products\ProductController;
use App\Http\Controllers\User\WatchlistController;

// Root is the marketplace: anyone starts browsing listings at /,
// guests included. It is never behind auth or otp.verified, so
// there is no / to /login loop for any user state.
Route::get('/', [HomeController::class, 'index'])->name('home');

// Old /home links (shared, bookmarked, indexed) land on / with
// their query string intact.
Route::get('home/{query?}', function (\Illuminate\Http\Request $request) {
    $query = $request->getQueryString();

    return redirect()->to('/'.($query ? '?'.$query : ''), 301);
});

// Watchlist, sales insights and posting are for every signed-in
// account, whatever its role. Guests are sent to login by the
// auth middleware, which remembers the intended page and returns
// there after sign-in.
Route::middleware(['auth', 'otp.verified'])->group(function () {

    // our products home page

    // this is the route for the user to see their sales insights and perform cruds
    Route::get('user/watchlist', [WatchlistController::class, 'index'])->name('watchlist');
    Route::post('products/{product}/watchlist', [WatchlistController::class, 'toggle'])->name('products.watchlist');
    Route::get('user/sales-insights', [SalesAnalyticsController::class, 'index'])->name('sales-insights');


    // Product routes
    Route::get('products/create', [ProductController::class, 'create'])->name('products.create');
    Route::post('products', [ProductController::class, 'store'])->middleware('profile.complete')->name('products.store');
    Route::get('products/{product}/posted', [ProductController::class, 'posted'])->name('products.posted');
    Route::delete('products/{product}', [ProductController::class, 'destroy'])->name('products.destroy');
    Route::get('products/{product}/edit', [ProductController::class, 'edit'])->name('products.edit');
    Route::put('products/{product}', [ProductController::class, 'update'])->name('products.update');
    // Product subcategory routes
    Route::get('/{category}/{subcategory}/{id}', [ProductController::class, 'showSubcategory'])->where([
        'id' => '[0-9]+'
    ]);
});
// Public listing detail (issue #34): guests can open shared links.
// Canonical URL is /products/{title-slug}-{public_id}; legacy numeric
// and wrong-slug URLs 301 to it, deleted listings answer 410.
Route::get('products/{product}', [ProductController::class, 'show'])->name('products.show');

Route::middleware(['auth', 'otp.verified', \App\Http\Middleware\RoleMiddleware::class . ':master_admin'])->group(function () {
    // Admin routes
    Route::get('dashboard', [AdminHomeController::class, 'dashboard'])->name('dashboard');
    Route::get('users', [AdminHomeController::class, 'users'])->name('users');
    Route::post('/users', [AdminHomeController::class, 'store'])->name('users.store');
    Route::put('/users/{user}', [AdminHomeController::class, 'update'])->name('users.update');
    Route::delete('/users/{user}', [AdminHomeController::class, 'destroy'])->name('users.destroy');
});

// Archived ad metadata: every staff role (master_admin, moderator,
// any future non-user role) can view; regular users and guests cannot.
Route::middleware(['auth', 'otp.verified'])->group(function () {
    Route::get('archived-listings', [AdminHomeController::class, 'archivedListings'])->name('admin.archived-listings');
});

Route::middleware(['auth', 'otp.verified', \App\Http\Middleware\RoleMiddleware::class . ':moderator'])->group(function () {
    // Moderator routes
    Route::get('moderator-dashboard',[ModeratorController::class, 'dashboard'])->name('moderator-dashboard');
});


require __DIR__ . '/settings.php';
require __DIR__ . '/auth.php';
