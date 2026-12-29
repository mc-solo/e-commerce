<?php

use App\Http\Controllers\Settings\PasswordController;
use App\Http\Controllers\Settings\ProfileController;
use Illuminate\Support\Facades\Route;

Route::middleware(['auth', 'otp.verified'])->group(function () {
    Route::redirect('settings', 'settings/profile');

    Route::get('settings/profile', [ProfileController::class, 'edit'])->name('profile.edit');
    Route::get('settings/master-profile', [ProfileController::class, 'master_edit'])->name('profile.master-edit');
    Route::get('settings/moderator-profile', [ProfileController::class, 'moderator_edit'])->name('profile.moderator-edit');

    Route::patch('settings/profile', [ProfileController::class, 'update'])->middleware('not-suspended')->name('profile.update');
    Route::delete('settings/profile', [ProfileController::class, 'destroy'])->middleware('not-suspended')->name('profile.destroy');

    Route::get('settings/password', [PasswordController::class, 'edit'])->name('password.edit');
    Route::get('settings/master-password', [PasswordController::class, 'master_edit'])->name('password.master-edit');
    Route::get('settings/moderator-password', [PasswordController::class, 'moderator_edit'])->name('password.moderator-edit');
    
    Route::put('settings/password', [PasswordController::class, 'update'])->middleware('not-suspended')->name('password.update');
    Route::put('settings/master-password', [PasswordController::class, 'update'])->middleware('not-suspended')->name('password.master-update');
    Route::put('settings/moderator-password', [PasswordController::class, 'update'])->middleware('not-suspended')->name('password.moderator-update');


});
