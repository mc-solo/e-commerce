<?php

namespace App\Services\Otp;

use RuntimeException;

class OtpException extends RuntimeException
{
    public function __construct(
        string $message,
        public int $statusCode = 422,
    ) {
        parent::__construct($message);
    }
}
