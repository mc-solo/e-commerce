<?php

namespace App\Http\Controllers\Auth;

use App\Http\Controllers\Controller;
use App\Models\User;
use App\Services\Auth\TelegramAuthException;
use App\Services\Auth\TelegramAuthService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Str;

/**
 * Continue with Telegram: OIDC redirect + callback.
 *
 * Also serves the posting re-ask: a signed-in user who declined the
 * phone share can run the same flow again to link a verified phone
 * to the account they already have.
 */
class TelegramAuthController extends Controller
{
    public function __construct(
        private TelegramAuthService $telegram,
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
                ->with('status', 'Telegram login is not set up yet. Continue with email.');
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
            $user = $this->telegram->userFromClaims($claims);
        } catch (TelegramAuthException $e) {
            return redirect()->route('login')->with('status', $e->getMessage());
        }

        // Phone re-ask from a signed-in account: only accept the
        // result when it resolved to that same account.
        if (! empty($flow['user_id']) && (int) $flow['user_id'] !== $user->id) {
            return redirect()->route('profile.complete')
                ->with('status', 'That Telegram account belongs to a different ET COM account. Share the phone number of this account to post.');
        }

        Auth::login($user, remember: true);
        $request->session()->regenerate();

        return redirect()->intended($this->afterAuthUrl($user));
    }

    private function redirectUri(): string
    {
        return config('services.telegram.redirect') ?: route('auth.telegram.callback');
    }

    private function afterAuthUrl(User $user): string
    {
        if (empty($user->name) || empty($user->phone_verified_at)) {
            return route('profile.complete');
        }

        return route('home');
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

        return redirect()->intended($this->afterAuthUrl($user));
    }
}
