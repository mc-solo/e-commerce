<?php

use App\Http\Controllers\Auth\AuthenticatedSessionController;
use App\Http\Controllers\Auth\CompleteProfileController;
use App\Http\Controllers\Auth\ConfirmablePasswordController;
use App\Http\Controllers\Auth\EmailVerificationNotificationController;
use App\Http\Controllers\Auth\EmailVerificationPromptController;
use App\Http\Controllers\Auth\MobileAuthController;
use App\Http\Controllers\Auth\OtpVerificationController;
use App\Http\Controllers\Auth\TelegramAuthController;
use App\Http\Controllers\Auth\VerifyEmailController;
use Illuminate\Support\Facades\Route;

// Telegram is the only sign-in option (issue #76). There is no
// email or password login, no register page, and no password
// reset flow. Existing accounts are matched by the verified
// phone number Telegram shares.

// Telegram login: guests sign in, signed-in users re-run it to
// share a verified phone number for posting.
Route::get('auth/telegram', [TelegramAuthController::class, 'redirect'])
    ->middleware('throttle:api-auth')
    ->name('auth.telegram');

Route::get('auth/telegram/callback', [TelegramAuthController::class, 'callback'])
    ->middleware('throttle:api-auth')
    ->name('auth.telegram.callback');

// Login library popup flow: the page posts the ID token Telegram
// returned; it is verified server-side before login.
Route::post('auth/telegram/token', [TelegramAuthController::class, 'token'])
    ->middleware('throttle:api-auth')
    ->name('auth.telegram.token');

// Mobile Telegram sign-in browser half: the app opens the start
// URL in the system browser, Telegram's callback finishes the attempt, and the browser lands on the
// plain done or failed page, which returns to the app on its own.
Route::get('auth/{provider}/mobile/{attempt}', [MobileAuthController::class, 'start'])
    ->whereIn('provider', ['telegram'])
    ->middleware('throttle:api-auth')
    ->name('auth.mobile.start');

Route::get('auth/mobile/done', [MobileAuthController::class, 'done'])
    ->name('auth.mobile.done');

Route::get('auth/mobile/failed', [MobileAuthController::class, 'failed'])
    ->name('auth.mobile.failed');

Route::middleware('guest')->group(function () {
    // The login page offers Continue with Telegram only. There
    // is no POST login endpoint behind it.
    Route::get('login', [AuthenticatedSessionController::class, 'create'])
        ->name('login');

    // Old email-era links land on the Telegram login page
    // instead of a 404.
    Route::redirect('register', '/login');
    Route::redirect('forgot-password', '/login');
    Route::redirect('reset-password/{token}', '/login');
});

Route::middleware('auth')->group(function () {
    Route::get('verify-otp', [OtpVerificationController::class, 'show'])
        ->name('otp.verify');

    Route::post('verify-otp/send', [OtpVerificationController::class, 'send'])
        ->middleware('throttle:otp-send')
        ->name('otp.send');

    Route::post('verify-otp', [OtpVerificationController::class, 'verify'])
        ->middleware('throttle:otp-verify')
        ->name('otp.confirm');

    // No otp.verified here: a Telegram user who declined the phone
    // share lands on this page to re-ask, before any contact is
    // verified.
    Route::get('complete-profile', [CompleteProfileController::class, 'show'])
        ->name('profile.complete');

    Route::post('complete-profile', [CompleteProfileController::class, 'update'])
        ->middleware('not-suspended')
        ->name('profile.complete.update');

    // Email verification stays for existing accounts that keep an
    // email address on their profile. It is not a sign-in option.
    Route::get('verify-email', EmailVerificationPromptController::class)
        ->name('verification.notice');

    Route::get('verify-email/{id}/{hash}', VerifyEmailController::class)
        ->middleware(['signed', 'throttle:6,1'])
        ->name('verification.verify');

    Route::post('email/verification-notification', [EmailVerificationNotificationController::class, 'store'])
        ->middleware('throttle:email-verification')
        ->name('verification.send');

    // Internal password confirmation for accounts that have a
    // password. Not a sign-in option.
    Route::get('confirm-password', [ConfirmablePasswordController::class, 'show'])
        ->name('password.confirm');

    Route::post('confirm-password', [ConfirmablePasswordController::class, 'store']);

    Route::post('logout', [AuthenticatedSessionController::class, 'destroy'])
        ->name('logout');
});
