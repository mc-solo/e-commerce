<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * Posting an item needs a name and a verified phone number so
 * buyers can reach the seller. The verified number comes from
 * sharing it through Telegram login. Browsing is not gated.
 */
class EnsureProfileCompleteForPosting
{
    public function handle(Request $request, Closure $next): Response
    {
        $user = $request->user();

        if ($user && (empty($user->name) || empty($user->phone_verified_at))) {
            return redirect()->route('profile.complete')
                ->with('status', 'Add your name and share your phone number with Telegram before posting an item, so buyers can reach you.');
        }

        return $next($request);
    }
}
