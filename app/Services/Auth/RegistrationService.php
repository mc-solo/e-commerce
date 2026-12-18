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
 * Minimal signup shared by web and API.
 *
 * New payload: channel (phone|email), identifier, password.
 * Old payload still accepted: name, email, phone_number,
 * password + password_confirmation.
 *
 * Returns the created user and the OTP channel to preselect
 * ('sms' for phone, 'email' for email).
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
            'channel' => ['required', Rule::in(['phone', 'email'])],
            'identifier' => ['required', 'string', 'max:255'],
            'password' => ['required', Rules\Password::defaults()],
            'name' => ['nullable', 'string', 'max:255'],
        ]);

        $channel = $validated['channel'];
        $identifier = trim($validated['identifier']);

        if ($channel === 'phone') {
            $phone = EthiopianPhone::normalize($identifier);

            if ($phone === null) {
                throw \Illuminate\Validation\ValidationException::withMessages([
                    'identifier' => EthiopianPhone::ERROR_MESSAGE,
                ]);
            }

            if (User::where('phone_number', $phone)->exists()) {
                throw \Illuminate\Validation\ValidationException::withMessages([
                    'identifier' => 'This phone number is already registered. Log in instead.',
                ]);
            }

            $user = $this->createUser(
                name: $validated['name'] ?? null,
                email: null,
                phone: $phone,
                password: $validated['password'],
            );

            return ['user' => $user, 'otp_channel' => 'sms'];
        }

        $email = strtolower($identifier);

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
            'email' => 'nullable|string|lowercase|email|max:255|unique:'.User::class,
            'password' => $passwordRules,
            'phone_number' => ['nullable', 'string', EthiopianPhone::rule(), 'unique:'.User::class.',phone_number'],
        ], [
            'phone_number.unique' => 'This phone number is already registered. Log in instead.',
        ]);

        if (empty($validated['email']) && empty($validated['phone_number'])) {
            throw \Illuminate\Validation\ValidationException::withMessages([
                'email' => 'Enter your email or phone number.',
            ]);
        }

        $user = $this->createUser(
            name: $validated['name'] ?? null,
            email: $validated['email'] ?? null,
            phone: $normalizedPhone,
            password: $validated['password'],
        );

        return [
            'user' => $user,
            'otp_channel' => $user->phone_number ? 'sms' : 'email',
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
