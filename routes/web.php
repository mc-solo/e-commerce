<?php

use App\Http\Controllers\Analytics\SalesAnalyticsController;
use App\Http\Controllers\MasterAdmin\AdminHomeController;
use App\Http\Controllers\HomeController;
use Illuminate\Support\Facades\Route;
use Inertia\Inertia;
use App\Http\Controllers\Products\ProductController;
use App\Http\Controllers\Auth\OAuthController;

Route::get('/', function () {
    return Inertia::render('welcome');
})->name('landing.page');

Route::middleware(['auth', 'verified', \App\Http\Middleware\RoleMiddleware::class . ':user'])->group(function () {
    // Regular user routes

    Route::get('user/sales-insights', [ItemCrudController::class, 'index'])->name('sales-insights');
       // our products home page
    Route::get('home/{query?}', [HomeController::class, 'index'])->name('home');

    // this is the route for the user to see their sales insights and perform cruds
    Route::get('user/sales-insights', [SalesAnalyticsController::class, 'index'])->name('sales-insights');


    // Product routes
    Route::get('products/create', [ProductController::class, 'create'])->name('products.create');
    Route::post('products', [ProductController::class, 'store'])->name('products.store');
    Route::get('products/{product}', [ProductController::class, 'show'])->name('products.show');
    Route::delete('products/{product}', [ProductController::class, 'destroy'])->name('products.destroy');
    Route::get('products/{product}/edit', [ProductController::class, 'edit'])->name('products.edit');
    Route::put('products/{product}', [ProductController::class, 'update'])->name('products.update');
    // Product subcategory routes
    Route::get('/{category}/{subcategory}/{id}', [ProductController::class, 'showSubcategory']) ->where([
        'id' => '[0-9]+'
    ]);
});
Route::middleware(['auth', 'verified', \App\Http\Middleware\RoleMiddleware::class . ':master_admin'])->group(function () {
    // Admin routes
    Route::get('dashboard', [AdminHomeController::class, 'dashboard'])->name('dashboard');
    Route::get('users', [AdminHomeController::class, 'users'])->name('users');
    Route::post('/users', [AdminHomeController::class, 'store'])->name('users.store');
    Route::put('/users/{user}', [AdminHomeController::class, 'update'])->name('users.update');
    Route::delete('/users/{user}', [AdminHomeController::class, 'destroy'])->name('users.destroy');
});

Route::get('/auth/redirect', [OAuthController::class, 'redirectToGoogle'])->name('auth.google.redirect');

Route::get('/auth/callback', [OAuthController::class, 'handleGoogleCallback'])->name('auth.google.callback');

require __DIR__ . '/settings.php';
require __DIR__ . '/auth.php';
