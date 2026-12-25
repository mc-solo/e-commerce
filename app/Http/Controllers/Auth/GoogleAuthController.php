<?php

namespace App\Http\Controllers\Auth;

use App\Http\Controllers\Controller;
use App\Models\User;
use App\Services\Auth\GoogleAuthException;
use App\Services\Auth\GoogleAuthService;
use App\Services\Auth\MobileAuthService;
use App\Support\AfterAuthRedirect;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Str;

/**
 * Continue with Google. Manual OIDC Authorization Code flow with
 * PKCE, mirroring the Telegram redirect fallback: guests sign in,
 * signed-in users connect Google to the account they already have.
 * The same callback also finishes mobile attempts, recognized by
 * the hashed state, without needing a session.
 */
class GoogleAuthController extends Controller
{
    private const DIFFERENT_ACCOUNT_MESSAGE = 'That Google account belongs to a different ET COM account.';

    public function __construct(
        private GoogleAuthService $google,
        private MobileAuthService $mobile,
    ) {}

    public function redirect(Request $request): RedirectResponse
    {
        if (! $this->google->isConfigured()) {
            // Local development has no Google client yet, so a
            // guarded fake login stands in. Never outside local.
            if (app()->environment('local')) {
                return $this->fakeLogin($request);
            }

            return redirect()->route('login')
                ->with('status', 'Google login is not set up yet. Continue with email.');
        }

        $state = Str::random(40);
        $codeVerifier = Str::random(64);

        $request->session()->put('google_auth', [
            'state' => $state,
            'code_verifier' => $codeVerifier,
            // Remember who asked, so a signed-in connect links to
            // that account instead of switching accounts.
            'user_id' => $request->user()?->id,
        ]);

        return redirect()->away(
            $this->google->authorizationUrl($state, $codeVerifier, $this->redirectUri())
        );
    }

    public function callback(Request $request): RedirectResponse
    {
        // Mobile attempts carry their own state; no session needed.
        $attempt = $this->mobile->attemptForCallbackState('google', $request->input('state'));

        if ($attempt !== null) {
            return $this->mobile->handleCallback($attempt, $request);
        }

        $flow = $request->session()->pull('google_auth');

        if ($request->filled('error') || ! $flow
            || ! hash_equals((string) ($flow['state'] ?? ''), (string) $request->input('state'))
            || ! $request->filled('code')) {
            return redirect()->route('login')
                ->with('status', 'Google login was cancelled. Please try again.');
        }

        try {
            $claims = $this->google->exchangeCode(
                (string) $request->input('code'),
                (string) $flow['code_verifier'],
                $this->redirectUri(),
            );
        } catch (GoogleAuthException $e) {
            return redirect()->route('login')->with('status', $e->getMessage());
        }

        $current = ! empty($flow['user_id']) ? User::find($flow['user_id']) : null;
        $existing = $this->google->resolveExistingUser($claims);

        if ($current !== null && $existing !== null && $existing->id !== $current->id) {
            return redirect()->route('profile.complete')
                ->with('status', self::DIFFERENT_ACCOUNT_MESSAGE);
        }

        $user = $this->google->userFromClaims($claims, $current);

        Auth::login($user, remember: true);
        $request->session()->regenerate();

        return redirect()->to(AfterAuthRedirect::url($request, $user));
    }

    private function redirectUri(): string
    {
        return config('services.google.redirect') ?: route('auth.google.callback');
    }

    /**
     * Local-only stand-in so the flow can be clicked through
     * without a Google client. Creates one stable dev account.
     */
    private function fakeLogin(Request $request): RedirectResponse
    {
        abort_unless(app()->environment('local'), 404);

        $user = $this->google->userFromClaims([
            'sub' => 'google-dev-user',
            'email' => 'google-dev@etcom.test',
            'email_verified' => true,
            'name' => 'Google Dev User',
        ], $request->user());

        Auth::login($user, remember: true);
        $request->session()->regenerate();

        return redirect()->to(AfterAuthRedirect::url($request, $user));
    }
}
