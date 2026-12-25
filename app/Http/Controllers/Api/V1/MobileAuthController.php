<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Services\Auth\MobileAuthService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\ValidationException;

/**
 * Mobile social sign-in attempts for Telegram and Google. The
 * app starts an attempt with its PKCE challenge, opens the
 * returned authorization URL in the system browser, then polls
 * exchange with its verifier until the browser flow finishes.
 * See App\Services\Auth\MobileAuthService for the full contract.
 */
class MobileAuthController extends Controller
{
    public function __construct(
        private MobileAuthService $mobile,
    ) {}

    public function start(Request $request, string $provider): JsonResponse
    {
        abort_unless(MobileAuthService::isProvider($provider), 404);

        $validated = $request->validate([
            'code_challenge' => ['required', 'string', 'max:128'],
        ]);

        $challenge = MobileAuthService::normalizeChallenge($validated['code_challenge']);

        if ($challenge === null) {
            throw ValidationException::withMessages([
                'code_challenge' => ['The code challenge must be base64url(sha256(verifier)).'],
            ]);
        }

        $attempt = $this->mobile->start($provider, $challenge);

        return response()->json([
            'data' => [
                'attempt_id' => $attempt->id,
                'authorization_url' => route('auth.mobile.start', [
                    'provider' => $provider,
                    'attempt' => $attempt->id,
                ]),
                'expires_in' => MobileAuthService::TTL_SECONDS,
            ],
        ], 201);
    }

    public function exchange(Request $request, string $provider): JsonResponse
    {
        abort_unless(MobileAuthService::isProvider($provider), 404);

        $validated = $request->validate([
            'attempt_id' => ['required', 'string', 'max:64'],
            'code_verifier' => ['required', 'string', 'max:256'],
        ]);

        [$status, $payload] = $this->mobile->exchange(
            $provider,
            $validated['attempt_id'],
            $validated['code_verifier'],
        );

        return response()->json($payload, $status);
    }
}
