<?php

use App\Http\Controllers\Auth\AuthenticatedSessionController;
use App\Http\Controllers\Auth\AuthFlowController;
use App\Http\Controllers\Auth\CompleteProfileController;
use App\Http\Controllers\Auth\ConfirmablePasswordController;
use App\Http\Controllers\Auth\EmailVerificationNotificationController;
use App\Http\Controllers\Auth\EmailVerificationPromptController;
use App\Http\Controllers\Auth\GoogleAuthController;
use App\Http\Controllers\Auth\MobileAuthController;
use App\Http\Controllers\Auth\NewPasswordController;
use App\Http\Controllers\Auth\OtpVerificationController;
use App\Http\Controllers\Auth\PasswordResetLinkController;
use App\Http\Controllers\Auth\RegisteredUserController;
use App\Http\Controllers\Auth\TelegramAuthController;
use App\Http\Controllers\Auth\VerifyEmailController;
use Illuminate\Support\Facades\Route;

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

// Google login: guests sign in, signed-in users connect Google
// to the account they already have.
Route::get('auth/google', [GoogleAuthController::class, 'redirect'])
    ->middleware('throttle:api-auth')
    ->name('auth.google');

Route::get('auth/google/callback', [GoogleAuthController::class, 'callback'])
    ->middleware('throttle:api-auth')
    ->name('auth.google.callback');

// Mobile social sign-in browser half: the app opens the start
// URL in the system browser, the provider callback above (or
// Telegram's) finishes the attempt, and the browser lands on the
// plain done or failed page with an etcom:// button back.
Route::get('auth/{provider}/mobile/{attempt}', [MobileAuthController::class, 'start'])
    ->whereIn('provider', ['telegram', 'google'])
    ->middleware('throttle:api-auth')
    ->name('auth.mobile.start');

Route::get('auth/mobile/done', [MobileAuthController::class, 'done'])
    ->name('auth.mobile.done');

Route::get('auth/mobile/failed', [MobileAuthController::class, 'failed'])
    ->name('auth.mobile.failed');

Route::middleware('guest')->group(function () {
    Route::get('register', [RegisteredUserController::class, 'create'])
        ->name('register');

    Route::post('register', [RegisteredUserController::class, 'store'])
        ->middleware('throttle:api-auth');

    Route::get('login', [AuthenticatedSessionController::class, 'create'])
        ->name('login');

    Route::post('login', [AuthenticatedSessionController::class, 'store'])
        ->middleware('throttle:login');

    // Combined log in or sign up flow (Airbnb/Uber pattern)
    Route::post('auth/identifier-check', [AuthFlowController::class, 'identifierCheck'])
        ->middleware('throttle:api-auth')
        ->name('auth.identifier-check');

    Route::post('auth/otp/start', [AuthFlowController::class, 'otpStart'])
        ->middleware('throttle:otp-send')
        ->name('auth.otp.start');

    Route::post('auth/otp/verify', [AuthFlowController::class, 'otpVerify'])
        ->middleware('throttle:otp-verify')
        ->name('auth.otp.verify');

    Route::post('auth/set-password', [AuthFlowController::class, 'setPassword'])
        ->middleware('throttle:api-auth')
        ->name('auth.set-password');

    Route::get('forgot-password', [PasswordResetLinkController::class, 'create'])
        ->name('password.request');

    Route::post('forgot-password', [PasswordResetLinkController::class, 'store'])
        ->middleware('throttle:password-reset')
        ->name('password.email');

    Route::get('reset-password/{token}', [NewPasswordController::class, 'create'])
        ->name('password.reset');

    Route::post('reset-password', [NewPasswordController::class, 'store'])
        ->name('password.store');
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

    Route::get('verify-email', EmailVerificationPromptController::class)
        ->name('verification.notice');

    Route::get('verify-email/{id}/{hash}', VerifyEmailController::class)
        ->middleware(['signed', 'throttle:6,1'])
        ->name('verification.verify');

    Route::post('email/verification-notification', [EmailVerificationNotificationController::class, 'store'])
        ->middleware('throttle:email-verification')
        ->name('verification.send');

    Route::get('confirm-password', [ConfirmablePasswordController::class, 'show'])
        ->name('password.confirm');

    Route::post('confirm-password', [ConfirmablePasswordController::class, 'store']);

    Route::post('logout', [AuthenticatedSessionController::class, 'destroy'])
        ->name('logout');

});
