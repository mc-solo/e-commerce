<?php

namespace App\Services\Auth;

use App\Models\User;
use App\Support\EthiopianPhone;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Rules;
use Spatie\Permission\Models\Role;

/**
 * Minimal email signup shared by web and API. Telegram login is
 * the primary path; this is the email fallback.
 *
 * New payload: identifier (email), password. A channel field is
 * still accepted for older clients, but only "email" is valid.
 * Old payload still accepted: name, email, phone_number (optional
 * contact detail), password + password_confirmation.
 *
 * Returns the created user and the OTP channel ('email').
 */
class RegistrationService
{
    /**
     * @return array{user: User, otp_channel: string}
     */
    public function register(Request $request): array
    {
        if ($request->filled('channel') || $request->filled('identifier')) {
            return $this->registerMinimal($request);
        }

        return $this->registerLegacy($request);
    }

    /**
     * @return array{user: User, otp_channel: string}
     */
    private function registerMinimal(Request $request): array
    {
        $validated = $request->validate([
            'channel' => ['nullable', Rule::in(['email'])],
            'identifier' => ['required', 'string', 'max:255'],
            'password' => ['required', Rules\Password::defaults()],
            'name' => ['nullable', 'string', 'max:255'],
        ]);

        $email = strtolower(trim($validated['identifier']));

        if (! filter_var($email, FILTER_VALIDATE_EMAIL)) {
            throw \Illuminate\Validation\ValidationException::withMessages([
                'identifier' => 'Enter a valid email address.',
            ]);
        }

        if (User::where('email', $email)->exists()) {
            throw \Illuminate\Validation\ValidationException::withMessages([
                'identifier' => 'This email is already registered. Log in instead.',
            ]);
        }

        $user = $this->createUser(
            name: $validated['name'] ?? null,
            email: $email,
            phone: null,
            password: $validated['password'],
        );

        return ['user' => $user, 'otp_channel' => 'email'];
    }

    /**
     * @return array{user: User, otp_channel: string}
     */
    private function registerLegacy(Request $request): array
    {
        $normalizedPhone = EthiopianPhone::normalize($request->input('phone_number'));
        if ($normalizedPhone !== null) {
            $request->merge(['phone_number' => $normalizedPhone]);
        }

        $passwordRules = ['required', Rules\Password::defaults()];
        if ($request->filled('password_confirmation')) {
            $passwordRules[] = 'confirmed';
        }

        $validated = $request->validate([
            'name' => 'nullable|string|max:255',
            'email' => 'required|string|lowercase|email|max:255|unique:'.User::class,
            'password' => $passwordRules,
            'phone_number' => ['nullable', 'string', EthiopianPhone::rule(), 'unique:'.User::class.',phone_number'],
        ], [
            'phone_number.unique' => 'This phone number is already registered. Log in instead.',
        ]);

        $user = $this->createUser(
            name: $validated['name'] ?? null,
            email: $validated['email'] ?? null,
            phone: $normalizedPhone,
            password: $validated['password'],
        );

        return [
            'user' => $user,
            'otp_channel' => 'email',
        ];
    }

    private function createUser(?string $name, ?string $email, ?string $phone, string $password): User
    {
        $user = User::create([
            'name' => $name,
            'email' => $email,
            'password' => Hash::make($password),
            'phone_number' => $phone,
        ]);

        if (Role::where('name', 'user')->exists()) {
            $user->assignRole('user');
        }

        return $user;
    }
}
