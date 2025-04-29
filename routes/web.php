<?php

use Illuminate\Support\Facades\Route;
use Inertia\Inertia;
use App\Http\Controllers\SalesInsightController;

Route::get('/', function () {
    return Inertia::render('welcome');
})->name('home');

Route::middleware(['auth', 'verified'])->group(function () {
    Route::get('home', function () {
        return Inertia::render('home');
    })->name('home');
});

Route::get('user/sales-insights', [SalesInsightController::class, 'index'])->name('sales-insights');

require __DIR__.'/settings.php';
require __DIR__.'/auth.php';
