<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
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
    public function register(Request $request): JsonResponse
    {
        $normalizedPhone = EthiopianPhone::normalize($request->input('phone_number'));
        if ($normalizedPhone !== null) {
            $request->merge(['phone_number' => $normalizedPhone]);
        }

        $validated = $request->validate([
            'name' => 'required|string|max:255',
            'email' => 'required|string|lowercase|email|max:255|unique:'.User::class,
            'password' => ['required', 'confirmed', Rules\Password::defaults()],
            'phone_number' => ['nullable', 'string', EthiopianPhone::rule(), 'unique:'.User::class.',phone_number'],
        ], [
            'phone_number.unique' => 'This phone number is already registered. Log in instead.',
        ]);

        $user = User::create([
            'name' => $validated['name'],
            'email' => $validated['email'],
            'password' => Hash::make($validated['password']),
            'phone_number' => $normalizedPhone,
        ]);

        if (Role::where('name', 'user')->exists()) {
            $user->assignRole('user');
        }

        return response()->json([
            'data' => [
                'user' => new UserResource($user),
                'token' => $user->createToken('api')->plainTextToken,
                'token_type' => 'Bearer',
            ],
            'message' => 'Account created. Verify your email or phone with a one-time code.',
        ], 201);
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
