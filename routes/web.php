<?php

use Illuminate\Support\Facades\Route;
use Inertia\Inertia;
use App\Http\Controllers\SalesInsightController;
use App\Http\Controllers\ProductDetailsController;

Route::get('/', function () {
    return Inertia::render('welcome');
})->name('home');

Route::middleware(['auth', 'verified'])->group(function () {
    Route::get('home', function () {
        return Inertia::render('home');
    })->name('home');
});

Route::get('user/sales-insights', [SalesInsightController::class, 'index'])->name('sales-insights');
Route::get('/product-details', [ProductDetailsController::class, 'index'])->name('product-details');

Route::middleware('auth')->group(function (){
    Route::get('products/create', [ProductController::class, 'create'])->name('products.create');
    Route::post('products', [ProductController::class, 'store'])->name('products.store');
    Route::get('products/{product}/edit', [ProductController::class, 'edit'])->name('products.edit');
    Route::put('products/{product}', [ProductController::class, 'update'])->name('products.update');
    Route::delete('products/{product}', [ProductController::class, 'destroy'])->name('products.destroy');
    Route::get('products/{product}', [ProductController::class, 'show'])->name('products.show');
});

require __DIR__.'/settings.php';
require __DIR__.'/auth.php';
