<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * Suspended accounts can browse and use the watchlist, but every
 * other write is blocked. Apply this middleware to write routes
 * only; logout and watchlist routes stay outside it. Login is
 * never blocked, so the account can see why it is suspended.
 */
class EnsureNotSuspended
{
    public const MESSAGE = 'Your account is suspended. You can browse and use your watchlist, but posting and other changes are blocked.';

    public function handle(Request $request, Closure $next): Response
    {
        $user = $request->user();

        if ($user && $user->isSuspended()) {
            if ($request->is('api/*') || $request->expectsJson()) {
                return response()->json([
                    'message' => self::MESSAGE,
                    'code' => 'account_suspended',
                    'suspension_reason' => $user->suspension_reason,
                ], 403);
            }

            return back()->with('error', self::MESSAGE);
        }

        return $next($request);
    }
}
