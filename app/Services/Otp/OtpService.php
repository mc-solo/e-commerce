<?php

namespace App\Services\Otp;

use App\Mail\OtpCodeMail;
use App\Models\OtpCode;
use App\Models\User;
use App\Services\Sms\SmsDriver;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\RateLimiter;
use Throwable;

class OtpService
{
    public const EXPIRY_MINUTES = 10;

    public const MAX_ATTEMPTS = 5;

    public const RESEND_COOLDOWN_SECONDS = 60;

    public const MAX_SENDS_PER_USER_PER_HOUR = 5;

    public const MAX_SENDS_PER_USER_PER_DAY = 10;

    public const MAX_SENDS_PER_DESTINATION_PER_HOUR = 5;

    public function __construct(
        private SmsDriver $smsDriver,
    ) {}

    /**
     * Generate a 6-digit code, store it hashed, and deliver it by email or SMS.
     *
     * @throws OtpException on cooldown, missing destination, or delivery failure
     */
    public function send(User $user, string $channel): OtpCode
    {
        $destination = match ($channel) {
            OtpCode::CHANNEL_EMAIL => $user->email,
            OtpCode::CHANNEL_SMS => $user->phone_number,
            default => throw new OtpException('Choose email or SMS to receive your code.'),
        };

        if (! $destination) {
            throw new OtpException(
                $channel === OtpCode::CHANNEL_SMS
                    ? 'Add a phone number to your account first, or verify by email.'
                    : 'Your account has no email address.'
            );
        }

        $lastSent = OtpCode::where('user_id', $user->id)
            ->where('channel', $channel)
            ->latest()
            ->first();

        if ($lastSent && $lastSent->created_at->gt(now()->subSeconds(self::RESEND_COOLDOWN_SECONDS))) {
            $wait = self::RESEND_COOLDOWN_SECONDS - (int) $lastSent->created_at->diffInSeconds(now());

            throw new OtpException("Please wait {$wait} seconds before requesting another code.");
        }

        $this->ensureWithinSendLimits($user, $destination);

        $code = str_pad((string) random_int(0, 999999), 6, '0', STR_PAD_LEFT);

        $otp = OtpCode::create([
            'user_id' => $user->id,
            'channel' => $channel,
            'destination' => $destination,
            'code_hash' => Hash::make($code),
            'expires_at' => now()->addMinutes(self::EXPIRY_MINUTES),
            'attempts' => 0,
        ]);

        try {
            $this->deliver($channel, $destination, $code);
        } catch (Throwable $e) {
            // Delivery failed: the code must not count as sent.
            $otp->delete();

            throw $e instanceof OtpException
                ? $e
                : new OtpException('We could not send your code right now. Please try again.');
        }

        $this->recordSend($user, $destination);

        // A fresh code replaces any older unused codes on this channel.
        OtpCode::where('user_id', $user->id)
            ->where('channel', $channel)
            ->whereNull('consumed_at')
            ->whereKeyNot($otp->id)
            ->update(['consumed_at' => now()]);

        return $otp;
    }

    /**
     * Verify a code. On success marks email_verified_at or phone_verified_at
     * depending on the channel the code was sent on, and returns that channel.
     *
     * @throws OtpException with a user-facing message on any failure
     */
    public function verify(User $user, string $code): string
    {
        $otp = OtpCode::where('user_id', $user->id)
            ->whereNull('consumed_at')
            ->latest()
            ->first();

        if (! $otp) {
            throw new OtpException('Request a new code first, then enter it here.');
        }

        if ($otp->isExpired()) {
            $otp->update(['consumed_at' => now()]);

            throw new OtpException('That code has expired. Request a new one.');
        }

        if ($otp->attempts >= self::MAX_ATTEMPTS) {
            $otp->update(['consumed_at' => now()]);

            throw new OtpException('Too many wrong attempts. Request a new code.');
        }

        if (! Hash::check($code, $otp->code_hash)) {
            $otp->increment('attempts');

            if ($otp->attempts >= self::MAX_ATTEMPTS) {
                $otp->update(['consumed_at' => now()]);

                throw new OtpException('Too many wrong attempts. Request a new code.');
            }

            throw new OtpException('That code is not correct. Check it and try again.');
        }

        $otp->update(['consumed_at' => now()]);

        if ($otp->channel === OtpCode::CHANNEL_SMS) {
            $user->forceFill(['phone_verified_at' => now()])->save();
        } else {
            $user->forceFill(['email_verified_at' => now()])->save();
        }

        return $otp->channel;
    }


    /**
     * Send a code to a phone/email identifier before an account exists
     * (signup) or for passwordless login. Channel here is the auth
     * channel: 'phone' or 'email'. Destination must already be
     * normalized (+251... for phone, lowercase for email).
     *
     * @throws OtpException on cooldown, limits, or delivery failure
     */
    public function sendToIdentifier(string $authChannel, string $destination, string $purpose = 'auth'): OtpCode
    {
        $channel = $authChannel === 'phone' ? OtpCode::CHANNEL_SMS : OtpCode::CHANNEL_EMAIL;

        $lastSent = OtpCode::where('destination', $destination)
            ->where('channel', $channel)
            ->latest()
            ->first();

        if ($lastSent && $lastSent->created_at->gt(now()->subSeconds(self::RESEND_COOLDOWN_SECONDS))) {
            $wait = self::RESEND_COOLDOWN_SECONDS - (int) $lastSent->created_at->diffInSeconds(now());

            throw new OtpException("Please wait {$wait} seconds before requesting another code.");
        }

        $destinationKey = 'otp-send:destination:'.sha1(strtolower($destination)).':hour';
        if (RateLimiter::tooManyAttempts($destinationKey, self::MAX_SENDS_PER_DESTINATION_PER_HOUR)) {
            throw new OtpException('Too many codes requested. Please wait and try again.', 429);
        }

        $code = str_pad((string) random_int(0, 999999), 6, '0', STR_PAD_LEFT);

        $existingUser = $channel === OtpCode::CHANNEL_SMS
            ? User::where('phone_number', $destination)->first()
            : User::where('email', $destination)->first();

        $otp = OtpCode::create([
            'user_id' => $existingUser?->id,
            'channel' => $channel,
            'purpose' => $purpose,
            'destination' => $destination,
            'code_hash' => Hash::make($code),
            'expires_at' => now()->addMinutes(self::EXPIRY_MINUTES),
            'attempts' => 0,
        ]);

        try {
            $this->deliver($channel, $destination, $code);
        } catch (Throwable $e) {
            $otp->delete();

            throw $e instanceof OtpException
                ? $e
                : new OtpException('We could not send your code right now. Please try again.');
        }

        RateLimiter::hit($destinationKey, 3600);

        OtpCode::where('destination', $destination)
            ->where('channel', $channel)
            ->whereNull('consumed_at')
            ->whereKeyNot($otp->id)
            ->update(['consumed_at' => now()]);

        return $otp;
    }

    /**
     * Verify a code sent to an identifier. Returns true on success.
     * Does not log anyone in or create an account; callers decide.
     *
     * @throws OtpException with a user-facing message on any failure
     */
    public function verifyIdentifierCode(string $authChannel, string $destination, string $code): bool
    {
        $channel = $authChannel === 'phone' ? OtpCode::CHANNEL_SMS : OtpCode::CHANNEL_EMAIL;

        $otp = OtpCode::where('destination', $destination)
            ->where('channel', $channel)
            ->whereNull('consumed_at')
            ->latest()
            ->first();

        if (! $otp) {
            throw new OtpException('Request a new code first, then enter it here.');
        }

        if ($otp->isExpired() || $otp->attempts >= self::MAX_ATTEMPTS) {
            $otp->update(['consumed_at' => now()]);

            throw new OtpException(
                $otp->isExpired()
                    ? 'That code has expired. Request a new one.'
                    : 'Too many wrong attempts. Request a new code.'
            );
        }

        if (! Hash::check($code, $otp->code_hash)) {
            $otp->increment('attempts');

            if ($otp->attempts >= self::MAX_ATTEMPTS) {
                $otp->update(['consumed_at' => now()]);
            }

            throw new OtpException('That code is not correct. Check it and try again.');
        }

        $otp->update(['consumed_at' => now()]);

        return true;
    }

    /**
     * Email and SMS both cost money and attract abuse, so sends are
     * capped per user and per destination on top of the resend
     * cooldown and the route throttles.
     *
     * @throws OtpException with status 429 when a cap is reached
     */
    private function ensureWithinSendLimits(User $user, string $destination): void
    {
        $limits = [
            ["otp-send:user:{$user->id}:hour", self::MAX_SENDS_PER_USER_PER_HOUR],
            ["otp-send:user:{$user->id}:day", self::MAX_SENDS_PER_USER_PER_DAY],
            ['otp-send:destination:'.sha1(strtolower($destination)).':hour', self::MAX_SENDS_PER_DESTINATION_PER_HOUR],
        ];

        foreach ($limits as [$key, $max]) {
            if (RateLimiter::tooManyAttempts($key, $max)) {
                $minutes = max(1, (int) ceil(RateLimiter::availableIn($key) / 60));

                throw new OtpException(
                    "Too many codes requested. Please wait about {$minutes} minute(s) and try again.",
                    429
                );
            }
        }
    }

    private function recordSend(User $user, string $destination): void
    {
        RateLimiter::hit("otp-send:user:{$user->id}:hour", 3600);
        RateLimiter::hit("otp-send:user:{$user->id}:day", 86400);
        RateLimiter::hit('otp-send:destination:'.sha1(strtolower($destination)).':hour', 3600);
    }

    private function deliver(string $channel, string $destination, string $code): void
    {
        if ($channel === OtpCode::CHANNEL_EMAIL) {
            Mail::to($destination)->send(new OtpCodeMail($code, self::EXPIRY_MINUTES));

            return;
        }

        $this->smsDriver->send(
            $destination,
            "Your ET COM verification code is {$code}. It expires in ".self::EXPIRY_MINUTES.' minutes.'
        );
    }
}
