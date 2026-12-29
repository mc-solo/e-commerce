<?php

namespace App\Support;

use App\Models\User;
use Illuminate\Http\Request;

/**
 * Where a user lands right after signing in, by any method.
 *
 * Order matters, and this is the piece that must not break:
 * 1. An incomplete profile (no name, or no verified phone) goes
 *    to complete-profile first. The intended page stays in the
 *    session, so finishing or skipping the profile still returns
 *    the user to where they were headed.
 * 2. Otherwise the intended page wins. That is the page a guest
 *    asked for before being sent to login, for example Post,
 *    Watchlist or Sales Insights from the sidebar.
 * 3. Otherwise the marketplace root, /, where anyone browses.
 */
class AfterAuthRedirect
{
    public static function url(Request $request, User $user): string
    {
        if (empty($user->name) || empty($user->phone_verified_at)) {
            return route('profile.complete');
        }

        return self::intendedOrHome($request);
    }

    /** Intended page if it is a safe local path, else the root. */
    public static function intendedOrHome(Request $request, ?string $default = null): string
    {
        $intended = $request->session()->pull('url.intended');

        if (is_string($intended) && self::isSafeLocalPath($intended)) {
            return $intended;
        }

        return $default ?? route('home');
    }

    private static function isSafeLocalPath(string $url): bool
    {
        $path = parse_url($url, PHP_URL_PATH);

        if (! is_string($path) || $path === '' || $path[0] !== '/') {
            return false;
        }

        // Never bounce back into the auth pages themselves, and
        // never off-site through a protocol-relative URL.
        if (str_starts_with($path, '//')) {
            return false;
        }

        // Legacy auth paths stay listed so an old intended URL
        // can never bounce a signed-in user back to a dead page.
        foreach (['/login', '/register', '/forgot-password', '/reset-password'] as $authPath) {
            if ($path === $authPath || str_starts_with($path, $authPath.'/')) {
                return false;
            }
        }

        return true;
    }
}
