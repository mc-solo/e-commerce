<?php

namespace App\Services\Sms;

use App\Services\Otp\OtpException;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use Throwable;

/**
 * AfroMessage SMS driver (https://www.afromessage.com).
 *
 * POST https://api.afromessage.com/api/send
 * Authorization: Bearer AFROMESSAGE_TOKEN
 * Body: { from?, to, message }
 */
class AfroMessageSmsDriver implements SmsDriver
{
    public function send(string $to, string $message): void
    {
        $token = config('services.sms.afromessage.token');
        $senderId = config('services.sms.afromessage.sender_id');

        if (! $token) {
            throw new OtpException('SMS is not configured yet. Please verify by email instead.');
        }

        $payload = array_filter([
            'from' => $senderId ?: null,
            'to' => $to,
            'message' => $message,
        ]);

        try {
            $response = Http::withToken($token)
                ->acceptJson()
                ->timeout(15)
                ->post('https://api.afromessage.com/api/send', $payload);
        } catch (Throwable $e) {
            Log::warning('AfroMessage SMS request failed', ['error' => $e->getMessage()]);

            throw new OtpException('We could not send the SMS right now. Please try again or verify by email.');
        }

        if (! $response->successful()) {
            Log::warning('AfroMessage SMS rejected', [
                'status' => $response->status(),
                'body' => $response->body(),
            ]);

            throw new OtpException('We could not send the SMS right now. Please try again or verify by email.');
        }
    }
}
