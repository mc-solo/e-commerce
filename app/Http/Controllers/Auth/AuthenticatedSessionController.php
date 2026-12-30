<?php

namespace App\Http\Controllers\Auth;

use App\Http\Controllers\Controller;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Cookie;
use Inertia\Inertia;
use Inertia\Response;

class AuthenticatedSessionController extends Controller
{
    /**
     * Show the login page.
     */
    public function create(Request $request): Response
    {
        // Telegram is the only sign-in option (issue #76).
        return Inertia::render('auth/login', [
            'status' => $request->session()->get('status'),
            // Google sign-in is configured later (issue #88). The
            // button shows below Telegram and only opens a coming
            // soon notice until this flips to a real OAuth flow.
            'google_coming_soon' => true,
        ]);
    }

    /**
     * Destroy an authenticated session.
     */
    public function destroy(Request $request): RedirectResponse
    {
        // Logout the user
        Auth::guard('web')->logout();

        // Invalidate the session
        $request->session()->invalidate();

        // Regenerate CSRF token
        $request->session()->regenerateToken();

        // Clear all cookies (including remember me)
        $cookie = Cookie::forget(\Illuminate\Support\Facades\Config::get('session.cookie'));
        $rememberCookie = Cookie::forget(Auth::getRecallerName());

        // Redirect with cookie clearing
        // Logout lands on the marketplace root, where anyone can
        // keep browsing as a guest.
        // Flash after invalidate so the message survives into the
        // fresh guest session and the home page can show the
        // success toast (issue #88). Only on success: this is the
        // only path out of destroy().
        return redirect()->route('home')
            ->with('success', 'Successfully logged out')
            ->withCookies([$cookie, $rememberCookie])
            ->withHeaders([
                'Cache-Control' => 'no-cache, no-store, max-age=0, must-revalidate',
                'Pragma' => 'no-cache',
                'Expires' => 'Fri, 01 Jan 1990 00:00:00 GMT',
            ]);
    }
}
