<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Services\Auth\TelegramAuthException;
use App\Services\Auth\TelegramAuthService;
use Illuminate\Validation\Rule;
use App\Http\Resources\UserResource;
use App\Models\User;
use App\Support\EthiopianPhone;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class AuthController extends Controller
{
    public function updateProfile(Request $request): JsonResponse
    {
        $user = $request->user();

        $normalizedPhone = EthiopianPhone::normalize($request->input('phone_number'));
        if ($normalizedPhone !== null) {
            $request->merge(['phone_number' => $normalizedPhone]);
        }

        $validated = $request->validate([
            'name' => ['sometimes', 'required', 'string', 'max:255'],
            'email' => [
                'sometimes', 'nullable', 'string', 'lowercase', 'email', 'max:255',
                Rule::unique(User::class, 'email')->ignore($user->id),
            ],
            'phone_number' => [
                'sometimes', 'nullable', 'string', EthiopianPhone::rule(),
                Rule::unique(User::class, 'phone_number')->ignore($user->id),
            ],
        ]);

        if (array_key_exists('email', $validated) && $validated['email'] !== $user->email) {
            $user->email_verified_at = null;
        }
        if (array_key_exists('phone_number', $validated) && $normalizedPhone !== $user->phone_number) {
            $user->phone_verified_at = null;
            $validated['phone_number'] = $normalizedPhone;
        }

        $user->fill($validated)->save();

        return response()->json([
            'data' => new UserResource($user->fresh()),
        ]);
    }

    /**
     * Log in with a Telegram ID token (from the native Telegram
     * login SDK or the web OIDC flow). The token is verified
     * against Telegram's JWKS before anything in it is trusted.
     * Returns a Sanctum token. This is the only API sign-in.
     */
    public function telegram(Request $request, TelegramAuthService $telegram): JsonResponse
    {
        $validated = $request->validate([
            'id_token' => ['required', 'string'],
        ]);

        try {
            $claims = $telegram->verifyIdToken($validated['id_token']);
            $user = $telegram->userFromClaims($claims);
        } catch (TelegramAuthException $e) {
            return response()->json(['message' => $e->getMessage()], 422);
        }

        return response()->json([
            'data' => [
                'user' => new UserResource($user),
                'token' => $user->createToken('api')->plainTextToken,
                'token_type' => 'Bearer',
            ],
        ]);
    }

    public function me(Request $request): JsonResponse
    {
        return response()->json([
            'data' => new UserResource($request->user()),
        ]);
    }

    public function logout(Request $request): JsonResponse
    {
        $request->user()->currentAccessToken()?->delete();

        return response()->json([
            'message' => 'Logged out.',
        ]);
    }
}
