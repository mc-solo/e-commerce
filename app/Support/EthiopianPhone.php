<?php

namespace App\Support;

use Closure;

/**
 * Ethiopian mobile numbers: Ethio Telecom (09...) and Safaricom Ethiopia (07...).
 *
 * Accepted input (spaces and dashes tolerated):
 *   0912 345 678, 0712-345-678, +251912345678, +251 712 345 678,
 *   251912345678, 912345678
 *
 * Normalized storage format: +2519xxxxxxxx or +2517xxxxxxxx.
 */
class EthiopianPhone
{
    public const ERROR_MESSAGE = 'Enter a valid Ethiopian phone number, for example 0912 345 678 (Ethio Telecom) or 0712 345 678 (Safaricom).';

    /**
     * Normalize a phone number to +2519xxxxxxxx / +2517xxxxxxxx,
     * or return null when it is not a valid Ethiopian mobile number.
     */
    public static function normalize(?string $phone): ?string
    {
        if ($phone === null) {
            return null;
        }

        $clean = preg_replace('/[\s\-()]+/', '', trim($phone));

        if ($clean === '' || $clean === null) {
            return null;
        }

        if (preg_match('/^\+251([79]\d{8})$/', $clean, $matches)) {
            return '+251'.$matches[1];
        }

        if (preg_match('/^251([79]\d{8})$/', $clean, $matches)) {
            return '+251'.$matches[1];
        }

        if (preg_match('/^0([79]\d{8})$/', $clean, $matches)) {
            return '+251'.$matches[1];
        }

        if (preg_match('/^([79]\d{8})$/', $clean, $matches)) {
            return '+251'.$matches[1];
        }

        return null;
    }

    public static function isValid(?string $phone): bool
    {
        return self::normalize($phone) !== null;
    }

    /**
     * Validation rule closure for use in $request->validate([...]).
     */
    public static function rule(): Closure
    {
        return function (string $attribute, mixed $value, Closure $fail): void {
            if ($value !== null && $value !== '' && ! self::isValid((string) $value)) {
                $fail(self::ERROR_MESSAGE);
            }
        };
    }
}
