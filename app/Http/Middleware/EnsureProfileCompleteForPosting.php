<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * Posting an item needs a name and a phone number so buyers can
 * reach the seller. Browsing and dashboard are not gated by this.
 */
class EnsureProfileCompleteForPosting
{
    public function handle(Request $request, Closure $next): Response
    {
        $user = $request->user();

        if ($user && (empty($user->name) || empty($user->phone_number))) {
            return redirect()->route('profile.complete')
                ->with('status', 'Add your name and phone number before posting an item, so buyers can reach you.');
        }

        return $next($request);
    }
}
