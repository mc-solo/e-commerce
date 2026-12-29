<?php

namespace App\Http\Controllers\Auth;

use App\Http\Controllers\Controller;
use App\Models\MobileAuthAttempt;
use App\Services\Auth\MobileAuthService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\View\View;

/**
 * Browser half of mobile Telegram sign-in. The app opens
 * /auth/{provider}/mobile/{attempt} in the system browser; this
 * redirects to the provider, whose callback lands on the plain
 * done or failed page. Those pages carry no code, token or
 * attempt id, an etcom:// return into the app, automatic with a button as fallback.
 */
class MobileAuthController extends Controller
{
    public function __construct(
        private MobileAuthService $mobile,
    ) {}

    public function start(string $provider, string $attempt): RedirectResponse|View
    {
        abort_unless(MobileAuthService::isProvider($provider), 404);

        $record = MobileAuthAttempt::whereKey($attempt)
            ->where('provider', $provider)
            ->first();

        abort_if($record === null, 404);

        if ($record->status === MobileAuthAttempt::STATUS_COMPLETE
            || $record->status === MobileAuthAttempt::STATUS_CONSUMED) {
            return $this->mobile->doneRedirect($provider);
        }

        if ($record->status === MobileAuthAttempt::STATUS_FAILED || $record->isExpired()) {
            return $this->mobile->failedRedirect($provider);
        }

        if (! $this->mobile->isConfigured($provider)) {
            if (app()->environment('local')) {
                return $this->mobile->completeWithLocalFake($record);
            }

            // Fail the attempt so the app stops polling and can
            // offer to try Telegram again.
            $this->mobile->markFailed($record);

            return view('auth.mobile-done', [
                'provider' => $provider,
                'failed' => true,
                'message' => ucfirst($provider).' sign-in is not set up yet. Return to the ET COM app and try again.',
            ]);
        }

        return redirect()->away($this->mobile->providerAuthorizationUrl($record));
    }

    public function done(Request $request): View
    {
        return view('auth.mobile-done', [
            'provider' => $this->provider($request),
            'failed' => false,
            'message' => 'You are signed in. Return to the ET COM app.',
        ]);
    }

    public function failed(Request $request): View
    {
        return view('auth.mobile-done', [
            'provider' => $this->provider($request),
            'failed' => true,
            'message' => 'Sign-in was cancelled. Return to the ET COM app and try again.',
        ]);
    }

    private function provider(Request $request): string
    {
        $provider = (string) $request->query('provider', 'telegram');

        return MobileAuthService::isProvider($provider) ? $provider : 'telegram';
    }
}
