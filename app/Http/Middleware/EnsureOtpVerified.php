<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * Authenticated users must have a verified contact (email code, or
 * a phone number shared through Telegram) before using protected
 * pages (posting, dashboard, settings). Public browsing stays
 * open to guests and unverified users.
 */
class EnsureOtpVerified
{
    public function handle(Request $request, Closure $next): Response
    {
        $user = $request->user();

        if ($user && ! $user->hasVerifiedContact()) {
            // A Telegram user who declined the phone share gets the
            // re-ask on complete-profile, not an email code page
            // they may not even have an email for.
            if ($user->telegram_id && empty($user->phone_verified_at)) {
                return redirect()->route('profile.complete')
                    ->with('status', 'Share your phone number with Telegram to post an item, so buyers can reach you.');
            }

            return redirect()->route('otp.verify');
        }

        return $next($request);
    }
}
