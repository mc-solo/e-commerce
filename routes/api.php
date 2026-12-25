<?php

use App\Http\Controllers\Api\V1\AdminArchivedListingController;
use App\Http\Controllers\Api\V1\AdminController;
use App\Http\Controllers\Api\V1\AdminUserController;
use App\Http\Controllers\Api\V1\AuthController;
use App\Http\Controllers\Api\V1\CategoryController;
use App\Http\Controllers\Api\V1\MobileAuthController;
use App\Http\Controllers\Api\V1\ModerationController;
use App\Http\Controllers\Api\V1\OtpController;
use App\Http\Controllers\Api\V1\ProductController;
use App\Http\Controllers\Api\V1\ReportController;
use App\Http\Controllers\Api\V1\SearchController;
use App\Http\Controllers\Api\V1\WatchlistController;
use Illuminate\Support\Facades\Route;

Route::prefix('v1')->group(function () {
    // Public browsing. Hidden, removed and sold listings are
    // excluded by the shared product filters.
    Route::get('products', [ProductController::class, 'index'])->name('api.v1.products.index');
    Route::get('products/facets', [ProductController::class, 'facets'])->name('api.v1.products.facets');
    Route::get('products/{product}', [ProductController::class, 'show'])->name('api.v1.products.show');
    Route::get('categories', [CategoryController::class, 'index'])->name('api.v1.categories.index');
    Route::get('announcements', [AdminController::class, 'announcements'])->name('api.v1.announcements.index');
    Route::get('search/suggestions', [SearchController::class, 'suggestions'])
        ->middleware('throttle:search-suggestions')->name('api.v1.search.suggestions');

    // Auth (rate limited). Suspended accounts can still log in
    // and browse; write routes below block them.
    Route::middleware('throttle:api-auth')->group(function () {
        Route::post('auth/register', [AuthController::class, 'register'])->name('api.v1.auth.register');
        Route::post('auth/login', [AuthController::class, 'login'])->name('api.v1.auth.login');
        Route::post('auth/telegram', [AuthController::class, 'telegram'])->name('api.v1.auth.telegram');
        Route::post('auth/google', [AuthController::class, 'google'])->name('api.v1.auth.google');
        // Mobile social sign-in: start an attempt, open the
        // authorization URL in the system browser, then poll
        // exchange with the app verifier. Exchange gets its own
        // limiter because polling is expected traffic.
        Route::post('auth/{provider}/mobile/start', [MobileAuthController::class, 'start'])
            ->whereIn('provider', ['telegram', 'google'])
            ->name('api.v1.auth.mobile.start');
        Route::post('auth/identifier-check', [AuthController::class, 'identifierCheck'])->name('api.v1.auth.identifier-check');
        Route::post('auth/otp/start', [AuthController::class, 'otpStart'])
            ->middleware('throttle:otp-send')->name('api.v1.auth.otp.start');
        Route::post('auth/otp/login', [AuthController::class, 'otpLogin'])
            ->middleware('throttle:otp-verify')->name('api.v1.auth.otp.login');
    });

    // Exchange polling sits outside api-auth on purpose: the app
    // polls every couple of seconds while the browser flow runs.
    Route::post('auth/{provider}/mobile/exchange', [MobileAuthController::class, 'exchange'])
        ->whereIn('provider', ['telegram', 'google'])
        ->middleware('throttle:mobile-auth-exchange')
        ->name('api.v1.auth.mobile.exchange');

    Route::middleware('auth:sanctum')->group(function () {
        // Allowed while suspended: browse helpers, watchlist, logout.
        Route::get('watchlist', [WatchlistController::class, 'index'])->name('api.v1.watchlist.index');
        Route::post('products/{product}/watchlist', [WatchlistController::class, 'toggle'])->name('api.v1.products.watchlist');
        Route::get('auth/me', [AuthController::class, 'me'])->name('api.v1.auth.me');
        Route::get('my/products', [ProductController::class, 'myProducts'])->name('api.v1.my.products');
        Route::post('auth/logout', [AuthController::class, 'logout'])->name('api.v1.auth.logout');

        // Staff reads stay available even if a staff account is
        // suspended; the permission check inside still applies.
        Route::get('admin/archived-listings', [AdminArchivedListingController::class, 'index'])->name('api.v1.admin.archived-listings');
        Route::get('moderation/reports', [ModerationController::class, 'reports'])->name('api.v1.moderation.reports');
        Route::get('moderation/users', [ModerationController::class, 'users'])->name('api.v1.moderation.users');
        Route::get('admin/users', [AdminUserController::class, 'index'])->name('api.v1.admin.users.index');
        Route::get('admin/categories', [AdminController::class, 'categories'])->name('api.v1.admin.categories.index');
        Route::get('admin/settings', [AdminController::class, 'settings'])->name('api.v1.admin.settings');
        Route::get('admin/announcements', [AdminController::class, 'adminAnnouncements'])->name('api.v1.admin.announcements.index');
        Route::get('admin/analytics', [AdminController::class, 'analytics'])->name('api.v1.admin.analytics');
        Route::get('admin/audit-logs', [AdminController::class, 'auditLogs'])->name('api.v1.admin.audit-logs');

        // Writes: blocked for suspended accounts.
        Route::middleware('not-suspended')->group(function () {
            Route::patch('auth/profile', [AuthController::class, 'updateProfile'])->name('api.v1.auth.profile');

            Route::post('products', [ProductController::class, 'store'])->name('api.v1.products.store');
            Route::post('products/{product}', [ProductController::class, 'update'])->name('api.v1.products.update');
            Route::put('products/{product}', [ProductController::class, 'update']);
            Route::delete('products/{product}', [ProductController::class, 'destroy'])->name('api.v1.products.destroy');
            Route::post('products/{product}/mark-sold', [ProductController::class, 'markSold'])->name('api.v1.products.mark-sold');

            Route::post('products/{product}/report', [ReportController::class, 'reportProduct'])->name('api.v1.products.report');
            Route::post('users/{user}/report', [ReportController::class, 'reportUser'])->name('api.v1.users.report');

            // Moderation (moderator and admin permissions).
            Route::patch('moderation/reports/{report}', [ModerationController::class, 'updateReport'])->name('api.v1.moderation.reports.update');
            Route::post('moderation/products/{product}/hide', [ModerationController::class, 'hideProduct'])->name('api.v1.moderation.products.hide');
            Route::post('moderation/products/{product}/remove', [ModerationController::class, 'removeProduct'])->name('api.v1.moderation.products.remove');
            Route::post('moderation/products/{product}/restore', [ModerationController::class, 'restoreProduct'])->name('api.v1.moderation.products.restore');
            Route::post('moderation/users/{user}/warn', [ModerationController::class, 'warnUser'])->name('api.v1.moderation.users.warn');
            Route::post('moderation/users/{user}/suspend', [ModerationController::class, 'suspendUser'])->name('api.v1.moderation.users.suspend');
            Route::post('moderation/users/{user}/unsuspend', [ModerationController::class, 'unsuspendUser'])->name('api.v1.moderation.users.unsuspend');

            // Admin only.
            Route::post('admin/users', [AdminUserController::class, 'store'])->name('api.v1.admin.users.store');
            Route::patch('admin/users/{user}/role', [AdminUserController::class, 'updateRole'])->name('api.v1.admin.users.role');
            Route::delete('admin/users/{user}', [AdminUserController::class, 'destroy'])->name('api.v1.admin.users.destroy');
            Route::post('admin/users/{id}/restore', [AdminUserController::class, 'restore'])->name('api.v1.admin.users.restore');
            Route::delete('admin/users/{id}/force', [AdminUserController::class, 'forceDestroy'])->name('api.v1.admin.users.force-destroy');

            Route::post('admin/categories', [AdminController::class, 'storeCategory'])->name('api.v1.admin.categories.store');
            Route::patch('admin/categories/{category}', [AdminController::class, 'updateCategory'])->name('api.v1.admin.categories.update');
            Route::delete('admin/categories/{category}', [AdminController::class, 'destroyCategory'])->name('api.v1.admin.categories.destroy');
            Route::post('admin/categories/{category}/subcategories', [AdminController::class, 'storeSubcategory'])->name('api.v1.admin.subcategories.store');
            Route::patch('admin/subcategories/{subcategory}', [AdminController::class, 'updateSubcategory'])->name('api.v1.admin.subcategories.update');
            Route::delete('admin/subcategories/{subcategory}', [AdminController::class, 'destroySubcategory'])->name('api.v1.admin.subcategories.destroy');

            Route::put('admin/settings', [AdminController::class, 'updateSettings'])->name('api.v1.admin.settings.update');
            Route::post('admin/announcements', [AdminController::class, 'storeAnnouncement'])->name('api.v1.admin.announcements.store');
            Route::patch('admin/announcements/{announcement}', [AdminController::class, 'updateAnnouncement'])->name('api.v1.admin.announcements.update');
            Route::delete('admin/announcements/{announcement}', [AdminController::class, 'destroyAnnouncement'])->name('api.v1.admin.announcements.destroy');

            Route::post('admin/products/{product}/feature', [AdminController::class, 'featureProduct'])->name('api.v1.admin.products.feature');
            Route::delete('admin/products/{product}/force', [AdminController::class, 'forceDestroyProduct'])->name('api.v1.admin.products.force-destroy');
            Route::post('admin/products/{id}/restore', [AdminController::class, 'restoreProduct'])->name('api.v1.admin.products.restore');

            Route::post('auth/otp/send', [OtpController::class, 'send'])
                ->middleware('throttle:otp-send')->name('api.v1.auth.otp.send');
            Route::post('auth/otp/verify', [OtpController::class, 'verify'])
                ->middleware('throttle:otp-verify')->name('api.v1.auth.otp.verify');
        });
    });
});
