<?php

namespace App\Http\Controllers\Auth;

use App\Http\Controllers\Controller;
use App\Models\User;
use App\Services\Auth\MobileAuthService;
use App\Services\Auth\TelegramAuthException;
use App\Services\Auth\TelegramAuthService;
use App\Support\AfterAuthRedirect;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Str;

/**
 * Continue with Telegram.
 *
 * Primary web flow is Telegram's official Login library popup: the
 * page receives an ID token and posts it to token() below, where it
 * is verified server-side before anything in it is trusted. The
 * manual OIDC redirect + callback stays as fallback for when the
 * library script cannot load.
 *
 * Both flows also serve the posting re-ask: a signed-in user who
 * declined the phone share can run the flow again to link a
 * verified phone to the account they already have.
 */
class TelegramAuthController extends Controller
{
    private const DIFFERENT_ACCOUNT_MESSAGE = 'That Telegram account belongs to a different ET COM account. Share the phone number of this account to post.';

    public function __construct(
        private TelegramAuthService $telegram,
        private MobileAuthService $mobile,
    ) {}

    public function redirect(Request $request): RedirectResponse
    {
        if (! $this->telegram->isConfigured()) {
            // Local development has no registered Telegram domain, so
            // a guarded fake login stands in. Never outside local.
            if (app()->environment('local')) {
                return $this->fakeLogin($request);
            }

            return redirect()->route('login')
                ->with('status', 'Telegram login is not set up yet. Please try again later.');
        }

        $state = Str::random(40);
        $codeVerifier = Str::random(64);

        $request->session()->put('telegram_auth', [
            'state' => $state,
            'code_verifier' => $codeVerifier,
            // Remember who asked, so a phone re-ask links to the
            // signed-in account instead of switching accounts.
            'user_id' => $request->user()?->id,
        ]);

        return redirect()->away(
            $this->telegram->authorizationUrl($state, $codeVerifier, $this->redirectUri())
        );
    }

    public function callback(Request $request): RedirectResponse
    {
        // Mobile attempts carry their own state; no session needed.
        $attempt = $this->mobile->attemptForCallbackState('telegram', $request->input('state'));

        if ($attempt !== null) {
            return $this->mobile->handleCallback($attempt, $request);
        }

        $flow = $request->session()->pull('telegram_auth');

        if ($request->filled('error') || ! $flow
            || ! hash_equals((string) ($flow['state'] ?? ''), (string) $request->input('state'))
            || ! $request->filled('code')) {
            return redirect()->route('login')
                ->with('status', 'Telegram login was cancelled. Please try again.');
        }

        try {
            $claims = $this->telegram->exchangeCode(
                (string) $request->input('code'),
                (string) $flow['code_verifier'],
                $this->redirectUri(),
            );
        } catch (TelegramAuthException $e) {
            return redirect()->route('login')->with('status', $e->getMessage());
        }

        $current = ! empty($flow['user_id']) ? User::find($flow['user_id']) : null;
        $user = $this->loginUserFromClaims($claims, $current);

        if ($user === null) {
            return redirect()->route('profile.complete')
                ->with('status', self::DIFFERENT_ACCOUNT_MESSAGE);
        }

        Auth::login($user, remember: true);
        $request->session()->regenerate();

        return redirect()->to($this->afterAuthUrl($request, $user));
    }

    /**
     * Login library flow: the page posts the ID token Telegram's
     * popup returned. The decoded user object from the client is
     * never trusted; only verified claims are used. The session
     * nonce issued with the page must match the token's nonce
     * claim, and it is consumed either way so a token cannot be
     * replayed. Error responses carry a fresh nonce for the retry.
     */
    public function token(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'id_token' => ['required', 'string'],
        ]);

        if (! filled(config('services.telegram.client_id'))) {
            return response()->json([
                'message' => 'Telegram login is not set up yet. Please try again later.',
            ], 422);
        }

        $issuedNonce = $request->session()->pull('telegram_login_nonce');

        try {
            $claims = $this->telegram->verifyIdToken($validated['id_token']);
        } catch (TelegramAuthException $e) {
            return $this->tokenError($request, $e->getMessage());
        }

        if ($issuedNonce !== null
            && ! hash_equals((string) $issuedNonce, (string) ($claims['nonce'] ?? ''))) {
            return $this->tokenError($request, 'Telegram login did not complete. Please try again.');
        }

        $user = $this->loginUserFromClaims($claims, $request->user());

        if ($user === null) {
            return $this->tokenError($request, self::DIFFERENT_ACCOUNT_MESSAGE);
        }

        Auth::login($user, remember: true);
        $request->session()->regenerate();

        return response()->json([
            'redirect' => $this->afterAuthUrl($request, $user),
        ]);
    }

    private function tokenError(Request $request, string $message): JsonResponse
    {
        $nonce = Str::random(40);
        $request->session()->put('telegram_login_nonce', $nonce);

        return response()->json([
            'message' => $message,
            'nonce' => $nonce,
        ], 422);
    }

    /**
     * Resolve verified claims to the account to log in. A signed-in
     * phone re-ask only accepts claims for that same account (or
     * claims matching no account yet, which link to it); claims for
     * a different existing account return null and change nothing.
     *
     * @param  array<string, mixed>  $claims
     */
    private function loginUserFromClaims(array $claims, ?User $current): ?User
    {
        $existing = $this->telegram->resolveExistingUser($claims);

        if ($current !== null && $existing !== null && $existing->id !== $current->id) {
            return null;
        }

        return $this->telegram->userFromClaims($claims, $current);
    }

    private function redirectUri(): string
    {
        return config('services.telegram.redirect') ?: route('auth.telegram.callback');
    }

    private function afterAuthUrl(Request $request, User $user): string
    {
        // Complete-profile first when needed, then the intended
        // page, then the marketplace root. See AfterAuthRedirect.
        return AfterAuthRedirect::url($request, $user);
    }

    /**
     * Local-only stand-in so the flow can be clicked through without
     * a registered HTTPS domain. Creates one stable dev account.
     */
    private function fakeLogin(Request $request): RedirectResponse
    {
        abort_unless(app()->environment('local'), 404);

        $user = $this->telegram->userFromClaims([
            'id' => 900000001,
            'name' => 'Telegram Dev User',
            'preferred_username' => 'etcom_dev',
            'phone_number' => '251912345678',
            'phone_number_verified' => true,
        ]);

        Auth::login($user, remember: true);
        $request->session()->regenerate();

        return redirect()->to($this->afterAuthUrl($request, $user));
    }
}
