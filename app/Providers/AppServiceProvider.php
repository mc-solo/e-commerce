<?php

namespace App\Providers;

use Illuminate\Database\Eloquent\Model;
use App\Services\Sms\AfroMessageSmsDriver;
use App\Services\Sms\LogSmsDriver;
use App\Services\Sms\SmsDriver;
use Illuminate\Cache\RateLimiting\Limit;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\ServiceProvider;

class AppServiceProvider extends ServiceProvider
{
    /**
     * Register any application services.
     */
    public function register(): void
    {
        $this->app->bind(SmsDriver::class, function () {
            // AfroMessage only when explicitly selected and a token exists;
            // otherwise codes are written to the log for local development.
            if (config('services.sms.driver') === 'afromessage'
                && config('services.sms.afromessage.token')) {
                return new AfroMessageSmsDriver;
            }

            return new LogSmsDriver;
        });
    }

    /**
     * Bootstrap any application services.
     */
    public function boot(): void
    {
        Model::preventLazyLoading(!app()->isProduction());

        $this->configureRateLimiting();
    }

    /**
     * Named rate limiters. Email and OTP sends are the expensive,
     * abuse-prone paths, so they are capped per user, per destination
     * (in OtpService) and per IP here.
     */
    protected function configureRateLimiting(): void
    {
        RateLimiter::for('api', fn (Request $request) => Limit::perMinute(60)
            ->by($request->user()?->id ?: $request->ip()));

        // Register/login: stricter than general API traffic.
        RateLimiter::for('api-auth', fn (Request $request) => [
            Limit::perMinute(10)->by($request->ip()),
            Limit::perHour(30)->by($request->ip()),
        ]);

        RateLimiter::for('otp-send', fn (Request $request) => [
            Limit::perMinute(3)->by($request->user()?->id ?: $request->ip()),
            Limit::perHour(20)->by($request->ip()),
        ]);

        RateLimiter::for('otp-verify', fn (Request $request) => [
            Limit::perMinute(10)->by($request->user()?->id ?: $request->ip()),
            Limit::perHour(60)->by($request->ip()),
        ]);

        // Password reset emails: per IP and per target address, so one
        // inbox cannot be flooded from many IPs either.
        RateLimiter::for('password-reset', fn (Request $request) => [
            Limit::perHour(10)->by($request->ip()),
            Limit::perHour(3)->by('email:'.strtolower((string) $request->input('email'))),
        ]);

        RateLimiter::for('email-verification', fn (Request $request) => [
            Limit::perMinute(6)->by($request->user()?->id ?: $request->ip()),
            Limit::perHour(10)->by($request->user()?->id ?: $request->ip()),
        ]);

        // Autocomplete fires while typing: generous per minute, still capped.
        RateLimiter::for('search-suggestions', fn (Request $request) => Limit::perMinute(120)->by($request->ip()));

        RateLimiter::for('login', fn (Request $request) => Limit::perMinute(10)->by($request->ip()));
    }
}
