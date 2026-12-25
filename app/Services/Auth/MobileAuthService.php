<?php

namespace App\Services\Auth;

use App\Http\Resources\UserResource;
use App\Models\MobileAuthAttempt;
use App\Models\User;
use Illuminate\Contracts\Encryption\DecryptException;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Str;

/**
 * Mobile social sign-in (Telegram and Google) through the system
 * browser. The native Telegram SDK route needs BotFather native
 * app registration plus a GitHub Packages token, so the app uses
 * the same browser OIDC flow as the web instead:
 *
 * 1. The app generates a PKCE verifier and posts its challenge to
 *    POST /api/v1/auth/{provider}/mobile/start. It gets an attempt
 *    id and an authorization URL on this domain.
 * 2. The app opens that URL in the system browser. This server
 *    generates the OIDC state and its own PKCE verifier, then
 *    redirects to the provider. The provider redirects back to
 *    the normal web callback, which recognizes the mobile attempt
 *    by the hashed state, exchanges the code server-side, and
 *    marks the attempt complete. The browser lands on a plain
 *    done page whose Open ET COM button uses etcom://auth/{provider}
 *    with no code, token or attempt id in the URL.
 * 3. The app polls POST /api/v1/auth/{provider}/mobile/exchange
 *    with the attempt id and its verifier. Only the holder of the
 *    verifier can collect the Sanctum token, exactly once.
 *
 * Attempts expire after ten minutes. Suspended accounts can log
 * in, same as every other login; write routes block them.
 */
class MobileAuthService
{
    public const TTL_SECONDS = 600;

    public function __construct(
        private TelegramAuthService $telegram,
        private GoogleAuthService $google,
    ) {}

    public static function isProvider(string $provider): bool
    {
        return in_array($provider, MobileAuthAttempt::PROVIDERS, true);
    }

    /**
     * A valid app challenge is base64url(sha256(verifier)): 43
     * base64url characters, padding optional. Returns the
     * normalized challenge without padding, or null when invalid.
     */
    public static function normalizeChallenge(string $challenge): ?string
    {
        $challenge = rtrim(trim($challenge), '=');

        return preg_match('/\A[A-Za-z0-9_-]{43}\z/', $challenge) === 1
            ? $challenge
            : null;
    }

    public function start(string $provider, string $codeChallenge): MobileAuthAttempt
    {
        // Housekeeping: attempts are useless a day after expiry.
        MobileAuthAttempt::where('expires_at', '<', now()->subDay())->delete();

        return MobileAuthAttempt::create([
            'provider' => $provider,
            'code_challenge' => $codeChallenge,
            'status' => MobileAuthAttempt::STATUS_PENDING,
            'expires_at' => now()->addSeconds(self::TTL_SECONDS),
        ]);
    }

    public function isConfigured(string $provider): bool
    {
        return $provider === MobileAuthAttempt::PROVIDER_GOOGLE
            ? $this->google->isConfigured()
            : $this->telegram->isConfigured();
    }

    /**
     * Browser step: mint fresh OIDC state plus server PKCE
     * verifier for this attempt and return the provider
     * authorization URL. Reloading the start page mints new
     * values, which invalidates any older provider tab.
     */
    public function providerAuthorizationUrl(MobileAuthAttempt $attempt): string
    {
        $state = Str::random(40);
        $codeVerifier = Str::random(64);

        $attempt->forceFill([
            'state_hash' => hash('sha256', $state),
            'provider_code_verifier' => $codeVerifier,
        ])->save();

        if ($attempt->provider === MobileAuthAttempt::PROVIDER_GOOGLE) {
            return $this->google->authorizationUrl($state, $codeVerifier, $this->googleRedirectUri());
        }

        return $this->telegram->authorizationUrl($state, $codeVerifier, $this->telegramRedirectUri());
    }

    /**
     * The mobile attempt a callback state belongs to, if any.
     * State is compared by hash, so the stored value alone cannot
     * be replayed as a state.
     */
    public function attemptForCallbackState(string $provider, mixed $state): ?MobileAuthAttempt
    {
        if (! is_string($state) || $state === '') {
            return null;
        }

        return MobileAuthAttempt::where('provider', $provider)
            ->where('state_hash', hash('sha256', $state))
            ->latest()
            ->first();
    }

    /**
     * Provider callback for a mobile attempt. Always lands the
     * browser on the plain done or failed page; the app collects
     * the result through the exchange endpoint.
     */
    public function handleCallback(MobileAuthAttempt $attempt, Request $request): RedirectResponse
    {
        if ($attempt->status === MobileAuthAttempt::STATUS_COMPLETE
            || $attempt->status === MobileAuthAttempt::STATUS_CONSUMED) {
            return $this->doneRedirect($attempt->provider);
        }

        if ($attempt->status === MobileAuthAttempt::STATUS_FAILED || $attempt->isExpired()) {
            return $this->failedRedirect($attempt->provider);
        }

        if ($request->filled('error') || ! $request->filled('code')) {
            $this->markFailed($attempt);

            return $this->failedRedirect($attempt->provider);
        }

        try {
            $codeVerifier = (string) $attempt->provider_code_verifier;
        } catch (DecryptException) {
            // App key changed mid-attempt; the attempt cannot finish.
            $this->markFailed($attempt);

            return $this->failedRedirect($attempt->provider);
        }

        try {
            $user = $attempt->provider === MobileAuthAttempt::PROVIDER_GOOGLE
                ? $this->google->userFromClaims($this->google->exchangeCode(
                    (string) $request->input('code'),
                    $codeVerifier,
                    $this->googleRedirectUri(),
                ))
                : $this->telegram->userFromClaims($this->telegram->exchangeCode(
                    (string) $request->input('code'),
                    $codeVerifier,
                    $this->telegramRedirectUri(),
                ));
        } catch (TelegramAuthException|GoogleAuthException) {
            $this->markFailed($attempt);

            return $this->failedRedirect($attempt->provider);
        }

        $completed = MobileAuthAttempt::whereKey($attempt->id)
            ->where('status', MobileAuthAttempt::STATUS_PENDING)
            ->update([
                'status' => MobileAuthAttempt::STATUS_COMPLETE,
                'user_id' => $user->id,
                'provider_code_verifier' => null,
                'updated_at' => now(),
            ]);

        return $completed === 1
            ? $this->doneRedirect($attempt->provider)
            : $this->failedRedirect($attempt->provider);
    }

    /**
     * Local-only stand-in, mirroring the web fake logins: with no
     * provider credentials and APP_ENV=local, the browser step
     * completes the attempt with a stable dev account so the app
     * flow can be clicked through. Never outside local.
     */
    public function completeWithLocalFake(MobileAuthAttempt $attempt): RedirectResponse
    {
        abort_unless(app()->environment('local'), 404);

        $user = $attempt->provider === MobileAuthAttempt::PROVIDER_GOOGLE
            ? $this->google->userFromClaims([
                'sub' => 'google-dev-user',
                'email' => 'google-dev@etcom.test',
                'email_verified' => true,
                'name' => 'Google Dev User',
            ])
            : $this->telegram->userFromClaims([
                'id' => 900000001,
                'name' => 'Telegram Dev User',
                'preferred_username' => 'etcom_dev',
                'phone_number' => '251912345678',
                'phone_number_verified' => true,
            ]);

        MobileAuthAttempt::whereKey($attempt->id)
            ->where('status', MobileAuthAttempt::STATUS_PENDING)
            ->update([
                'status' => MobileAuthAttempt::STATUS_COMPLETE,
                'user_id' => $user->id,
                'provider_code_verifier' => null,
                'updated_at' => now(),
            ]);

        return $this->doneRedirect($attempt->provider);
    }

    public function markFailed(MobileAuthAttempt $attempt): void
    {
        MobileAuthAttempt::whereKey($attempt->id)
            ->where('status', MobileAuthAttempt::STATUS_PENDING)
            ->update([
                'status' => MobileAuthAttempt::STATUS_FAILED,
                'provider_code_verifier' => null,
                'updated_at' => now(),
            ]);
    }

    /**
     * App polling step. Returns [HTTP status, JSON payload].
     * The verifier is checked before any status is revealed, so
     * a wrong verifier learns nothing and consumes nothing.
     *
     * @return array{0: int, 1: array<string, mixed>}
     */
    public function exchange(string $provider, string $attemptId, string $codeVerifier): array
    {
        $attempt = MobileAuthAttempt::whereKey($attemptId)
            ->where('provider', $provider)
            ->first();

        if ($attempt === null) {
            return [404, ['message' => 'Sign-in attempt not found. Please try again.']];
        }

        $challenge = rtrim(strtr(base64_encode(hash('sha256', $codeVerifier, true)), '+/', '-_'), '=');

        if (! hash_equals($attempt->code_challenge, $challenge)) {
            return [422, ['message' => 'Sign-in could not be verified. Please try again.']];
        }

        if ($attempt->status === MobileAuthAttempt::STATUS_CONSUMED || $attempt->consumed_at !== null) {
            return [409, [
                'message' => 'This sign-in was already used. Please try again.',
                'data' => ['status' => 'consumed'],
            ]];
        }

        if ($attempt->status === MobileAuthAttempt::STATUS_FAILED) {
            return [422, [
                'message' => 'Sign-in was cancelled. Please try again.',
                'data' => ['status' => 'failed'],
            ]];
        }

        if ($attempt->isExpired()) {
            return [410, [
                'message' => 'This sign-in has expired. Please try again.',
                'data' => ['status' => 'expired'],
            ]];
        }

        if ($attempt->status !== MobileAuthAttempt::STATUS_COMPLETE) {
            return [202, [
                'message' => 'Waiting for sign-in to finish.',
                'data' => ['status' => 'pending'],
            ]];
        }

        // Consume atomically: exactly one exchange can win, even
        // if the app polls from two places at once.
        $consumed = MobileAuthAttempt::whereKey($attempt->id)
            ->where('status', MobileAuthAttempt::STATUS_COMPLETE)
            ->whereNull('consumed_at')
            ->update([
                'status' => MobileAuthAttempt::STATUS_CONSUMED,
                'consumed_at' => now(),
                'updated_at' => now(),
            ]);

        if ($consumed !== 1) {
            return [409, [
                'message' => 'This sign-in was already used. Please try again.',
                'data' => ['status' => 'consumed'],
            ]];
        }

        $user = $attempt->user_id !== null ? User::find($attempt->user_id) : null;

        if ($user === null) {
            return [422, [
                'message' => 'Sign-in did not complete. Please try again.',
                'data' => ['status' => 'failed'],
            ]];
        }

        return [200, [
            'data' => [
                'user' => new UserResource($user),
                'token' => $user->createToken('api')->plainTextToken,
                'token_type' => 'Bearer',
            ],
        ]];
    }

    public function doneRedirect(string $provider): RedirectResponse
    {
        return redirect()->route('auth.mobile.done', ['provider' => $provider]);
    }

    public function failedRedirect(string $provider): RedirectResponse
    {
        return redirect()->route('auth.mobile.failed', ['provider' => $provider]);
    }

    private function telegramRedirectUri(): string
    {
        return config('services.telegram.redirect') ?: route('auth.telegram.callback');
    }

    private function googleRedirectUri(): string
    {
        return config('services.google.redirect') ?: route('auth.google.callback');
    }
}
