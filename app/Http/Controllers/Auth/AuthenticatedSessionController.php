<?php

namespace App\Http\Controllers\Auth;

use App\Http\Controllers\Controller;
use App\Http\Requests\Auth\LoginRequest;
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
        if (Auth::check()) {
            $user = Auth::user();

            if (! $user->hasVerifiedContact()) {
                return redirect()->route('otp.verify');
            }

            // Check if user has any roles first
            if ($user->roles->isEmpty()) {
                return redirect()->route('home');
            }
            // Use contains() or has() method for role checking
            if ($user->roles->contains('id', 1)) {
                return redirect()->intended(route('dashboard'));
            } if ($user->roles->contains('id', 2)) {
                return redirect()->intended(route('moderator-dashboard'));
            }

            return redirect()->intended(route('home'));
        }

        // Not authenticated
        return redirect()->route('home');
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
        return redirect('/login')
            ->withCookies([$cookie, $rememberCookie])
            ->withHeaders([
                'Cache-Control' => 'no-cache, no-store, max-age=0, must-revalidate',
                'Pragma' => 'no-cache',
                'Expires' => 'Fri, 01 Jan 1990 00:00:00 GMT',
            ]);
    }
}
