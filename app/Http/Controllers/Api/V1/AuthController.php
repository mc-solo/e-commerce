<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Auth\AuthFlowController;
use App\Http\Controllers\Controller;
use App\Services\Auth\RegistrationService;
use App\Services\Otp\OtpException;
use App\Services\Otp\OtpService;
use Illuminate\Validation\Rule;
use App\Http\Resources\UserResource;
use App\Models\User;
use App\Support\EthiopianPhone;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Validation\Rules;
use Illuminate\Validation\ValidationException;
use Spatie\Permission\Models\Role;

class AuthController extends Controller
{
    public function register(Request $request, RegistrationService $registration): JsonResponse
    {
        ['user' => $user] = $registration->register($request);

        return response()->json([
            'data' => [
                'user' => new UserResource($user),
                'token' => $user->createToken('api')->plainTextToken,
                'token_type' => 'Bearer',
            ],
            'message' => 'Account created. Verify your email or phone with a one-time code.',
        ], 201);
    }

    public function identifierCheck(Request $request): JsonResponse
    {
        [$channel, $destination] = $this->resolveIdentifier($request);

        return response()->json([
            'data' => [
                'exists' => $this->findUser($channel, $destination) !== null,
                'channel' => $channel,
                'masked_destination' => AuthFlowController::mask($channel, $destination),
            ],
        ]);
    }

    public function otpStart(Request $request, OtpService $otpService): JsonResponse
    {
        [$channel, $destination] = $this->resolveIdentifier($request);
        $exists = $this->findUser($channel, $destination) !== null;

        try {
            $otpService->sendToIdentifier($channel, $destination, $exists ? 'login' : 'register');
        } catch (OtpException $e) {
            return response()->json(['message' => $e->getMessage()], $e->getCode() === 429 ? 429 : 422);
        }

        return response()->json([
            'data' => [
                'exists' => $exists,
                'channel' => $channel,
                'masked_destination' => AuthFlowController::mask($channel, $destination),
                'resend_after_seconds' => OtpService::RESEND_COOLDOWN_SECONDS,
            ],
        ]);
    }

    /**
     * Passwordless login for an existing account. For a new identifier,
     * include password and the account is created after the code checks out.
     */
    public function otpLogin(Request $request, OtpService $otpService): JsonResponse
    {
        [$channel, $destination] = $this->resolveIdentifier($request);

        $request->validate([
            'code' => ['required', 'string', 'size:6'],
            'password' => ['nullable', Rules\Password::defaults()],
        ]);

        try {
            $otpService->verifyIdentifierCode($channel, $destination, $request->input('code'));
        } catch (OtpException $e) {
            return response()->json(['message' => $e->getMessage()], 422);
        }

        $user = $this->findUser($channel, $destination);

        if (! $user) {
            if (! $request->filled('password')) {
                return response()->json([
                    'message' => 'Code verified. Send a password to create your account.',
                    'data' => ['next' => 'set-password'],
                ], 422);
            }

            $user = User::create([
                'name' => null,
                'email' => $channel === 'email' ? $destination : null,
                'phone_number' => $channel === 'phone' ? $destination : null,
                'password' => Hash::make($request->input('password')),
            ]);

            if (Role::where('name', 'user')->exists()) {
                $user->assignRole('user');
            }
        }

        if ($channel === 'phone') {
            $user->forceFill(['phone_verified_at' => now()])->save();
        } else {
            $user->forceFill(['email_verified_at' => now()])->save();
        }

        return response()->json([
            'data' => [
                'user' => new UserResource($user),
                'token' => $user->createToken('api')->plainTextToken,
                'token_type' => 'Bearer',
            ],
        ]);
    }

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
     * @return array{0: string, 1: string}
     */
    private function resolveIdentifier(Request $request): array
    {
        $validated = $request->validate([
            'channel' => ['required', Rule::in(['phone', 'email'])],
            'identifier' => ['required', 'string', 'max:255'],
        ]);

        if ($validated['channel'] === 'phone') {
            $phone = EthiopianPhone::normalize($validated['identifier']);

            if ($phone === null) {
                throw ValidationException::withMessages([
                    'identifier' => [EthiopianPhone::ERROR_MESSAGE],
                ]);
            }

            return ['phone', $phone];
        }

        $email = strtolower(trim($validated['identifier']));

        if (! filter_var($email, FILTER_VALIDATE_EMAIL)) {
            throw ValidationException::withMessages([
                'identifier' => ['Enter a valid email address.'],
            ]);
        }

        return ['email', $email];
    }

    private function findUser(string $channel, string $destination): ?User
    {
        return $channel === 'phone'
            ? User::where('phone_number', $destination)->first()
            : User::where('email', $destination)->first();
    }

    /**
     * Log in with email or Ethiopian phone number.
     * Send one of: login, email, phone_number, plus password.
     */
    public function login(Request $request): JsonResponse
    {
        $request->validate([
            'login' => 'nullable|string',
            'email' => 'nullable|string',
            'phone_number' => 'nullable|string',
            'password' => 'required|string',
        ]);

        $identifier = $request->input('login') ?? $request->input('email') ?? $request->input('phone_number');

        if (! $identifier) {
            throw ValidationException::withMessages([
                'login' => ['Enter your email or phone number.'],
            ]);
        }

        $normalizedPhone = EthiopianPhone::normalize($identifier);

        $user = User::where('email', strtolower($identifier))
            ->when($normalizedPhone, fn ($query) => $query->orWhere('phone_number', $normalizedPhone))
            ->first();

        if (! $user || ! Hash::check($request->input('password'), $user->password)) {
            throw ValidationException::withMessages([
                'login' => ['These credentials do not match our records.'],
            ]);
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
