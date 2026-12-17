<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * Authenticated users must verify either their email or their phone number
 * with a one-time code before using protected pages (posting, dashboard,
 * settings). Public browsing stays open to guests and unverified users.
 */
class EnsureOtpVerified
{
    public function handle(Request $request, Closure $next): Response
    {
        $user = $request->user();

        if ($user && ! $user->hasVerifiedContact()) {
            return redirect()->route('otp.verify');
        }

        return $next($request);
    }
}
