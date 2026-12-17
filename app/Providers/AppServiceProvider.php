<?php

namespace App\Providers;

use Illuminate\Database\Eloquent\Model;
use App\Services\Sms\AfroMessageSmsDriver;
use App\Services\Sms\LogSmsDriver;
use App\Services\Sms\SmsDriver;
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
    }
}
