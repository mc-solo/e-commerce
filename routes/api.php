<?php

use App\Http\Controllers\Api\V1\AdminArchivedListingController;
use App\Http\Controllers\Api\V1\AuthController;
use App\Http\Controllers\Api\V1\CategoryController;
use App\Http\Controllers\Api\V1\OtpController;
use App\Http\Controllers\Api\V1\ProductController;
use App\Http\Controllers\Api\V1\SearchController;
use App\Http\Controllers\Api\V1\WatchlistController;
use Illuminate\Support\Facades\Route;

Route::prefix('v1')->group(function () {
    // Public browsing
    Route::get('products', [ProductController::class, 'index'])->name('api.v1.products.index');
    Route::get('products/facets', [ProductController::class, 'facets'])->name('api.v1.products.facets');
    Route::get('products/{product}', [ProductController::class, 'show'])->name('api.v1.products.show');
    Route::get('categories', [CategoryController::class, 'index'])->name('api.v1.categories.index');
    Route::get('search/suggestions', [SearchController::class, 'suggestions'])
        ->middleware('throttle:search-suggestions')->name('api.v1.search.suggestions');

    // Auth (rate limited)
    Route::middleware('throttle:api-auth')->group(function () {
        Route::post('auth/register', [AuthController::class, 'register'])->name('api.v1.auth.register');
        Route::post('auth/login', [AuthController::class, 'login'])->name('api.v1.auth.login');
        Route::post('auth/telegram', [AuthController::class, 'telegram'])->name('api.v1.auth.telegram');
        Route::post('auth/identifier-check', [AuthController::class, 'identifierCheck'])->name('api.v1.auth.identifier-check');
        Route::post('auth/otp/start', [AuthController::class, 'otpStart'])
            ->middleware('throttle:otp-send')->name('api.v1.auth.otp.start');
        Route::post('auth/otp/login', [AuthController::class, 'otpLogin'])
            ->middleware('throttle:otp-verify')->name('api.v1.auth.otp.login');
    });

    Route::middleware('auth:sanctum')->group(function () {
        Route::get('watchlist', [WatchlistController::class, 'index'])->name('api.v1.watchlist.index');
        Route::post('products/{product}/watchlist', [WatchlistController::class, 'toggle'])->name('api.v1.products.watchlist');
        Route::get('auth/me', [AuthController::class, 'me'])->name('api.v1.auth.me');
        Route::post('auth/logout', [AuthController::class, 'logout'])->name('api.v1.auth.logout');
        Route::patch('auth/profile', [AuthController::class, 'updateProfile'])->name('api.v1.auth.profile');

        Route::post('products', [ProductController::class, 'store'])->name('api.v1.products.store');
        Route::get('admin/archived-listings', [AdminArchivedListingController::class, 'index'])->name('api.v1.admin.archived-listings');
        Route::post('products/{product}', [ProductController::class, 'update'])->name('api.v1.products.update');
        Route::put('products/{product}', [ProductController::class, 'update']);

        Route::post('auth/otp/send', [OtpController::class, 'send'])
            ->middleware('throttle:otp-send')->name('api.v1.auth.otp.send');
        Route::post('auth/otp/verify', [OtpController::class, 'verify'])
            ->middleware('throttle:otp-verify')->name('api.v1.auth.otp.verify');
    });
});
