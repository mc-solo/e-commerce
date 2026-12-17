<?php

namespace App\Services\Sms;

use App\Services\Otp\OtpException;

interface SmsDriver
{
    /**
     * Send an SMS to a normalized +251 phone number.
     *
     * @throws OtpException when the provider rejects or cannot deliver the message
     */
    public function send(string $to, string $message): void;
}
