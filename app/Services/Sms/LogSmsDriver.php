<?php

namespace App\Services\Sms;

use Illuminate\Support\Facades\Log;

/**
 * Local development driver: writes the SMS to the Laravel log instead of
 * sending it. Used automatically when no AfroMessage token is configured.
 */
class LogSmsDriver implements SmsDriver
{
    public function send(string $to, string $message): void
    {
        Log::info("[SMS log driver] To: {$to} Message: {$message}");
    }
}
