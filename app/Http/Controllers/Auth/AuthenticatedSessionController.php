<?php

namespace App\Http\Controllers\Auth;

use App\Http\Controllers\Controller;
use App\Http\Requests\Auth\LoginRequest;
use App\Support\AfterAuthRedirect;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Route;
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
        return Inertia::render('auth/login', [
            'canResetPassword' => Route::has('password.request'),
            'status' => $request->session()->get('status'),
        ]);
    }

    /**
     * Handle an incoming authentication request.
     */
    public function store(LoginRequest $request): RedirectResponse
    {
        $request->authenticate();

        $request->session()->regenerate();

        $user = Auth::user();

        if (! $user->hasVerifiedContact()) {
            // Intended page stays in the session; OTP verification
            // returns the user there afterwards.
            return redirect()->route('otp.verify');
        }

        // The page the guest originally asked for wins. Staff
        // without an intended page land on their dashboard,
        // everyone else on the marketplace root.
        $default = match (true) {
            $user->hasRole('master_admin') => route('dashboard'),
            $user->hasRole('moderator') => route('moderator-dashboard'),
            default => route('home'),
        };

        return redirect()->to(AfterAuthRedirect::intendedOrHome($request, $default));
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
        return redirect()->route('home')
            ->withCookies([$cookie, $rememberCookie])
            ->withHeaders([
                'Cache-Control' => 'no-cache, no-store, max-age=0, must-revalidate',
                'Pragma' => 'no-cache',
                'Expires' => 'Fri, 01 Jan 1990 00:00:00 GMT',
            ]);
    }
}
