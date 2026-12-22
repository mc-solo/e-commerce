<?php

namespace App\Http\Controllers\Auth;

use App\Http\Controllers\Controller;
use App\Models\User;
use App\Services\Otp\OtpException;
use App\Services\Otp\OtpService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Hash;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Rules;
use Spatie\Permission\Models\Role;

/**
 * Email fallback auth: one email address first, then the flow
 * branches. Existing account: password, or email code login via
 * "Try another way". New account: email code first, account is
 * created only after the code is verified, then set a password.
 * Telegram login is the primary path (TelegramAuthController).
 */
class AuthFlowController extends Controller
{
    public function __construct(
        private OtpService $otpService,
    ) {}

    public function identifierCheck(Request $request): JsonResponse
    {
        $destination = $this->resolveIdentifier($request);

        return response()->json([
            'exists' => $this->findUser($destination) !== null,
            'channel' => 'email',
            'masked_destination' => self::mask($destination),
        ]);
    }

    public function otpStart(Request $request): JsonResponse
    {
        $destination = $this->resolveIdentifier($request);
        $exists = $this->findUser($destination) !== null;

        try {
            $this->otpService->sendToIdentifier($destination, $exists ? 'login' : 'register');
        } catch (OtpException $e) {
            return response()->json(['message' => $e->getMessage()], $e->getCode() === 429 ? 429 : 422);
        }

        $request->session()->put('auth_flow', [
            'channel' => 'email',
            'destination' => $destination,
            'exists' => $exists,
            'otp_verified' => false,
        ]);

        return response()->json([
            'exists' => $exists,
            'channel' => 'email',
            'masked_destination' => self::mask($destination),
            'resend_after_seconds' => OtpService::RESEND_COOLDOWN_SECONDS,
        ]);
    }

    public function otpVerify(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'code' => ['required', 'string', 'size:6'],
        ]);

        $flow = $request->session()->get('auth_flow');

        if (! $flow) {
            return response()->json(['message' => 'Start again with your email address.'], 422);
        }

        try {
            $this->otpService->verifyIdentifierCode($flow['destination'], $validated['code']);
        } catch (OtpException $e) {
            return response()->json(['message' => $e->getMessage()], 422);
        }

        $user = $this->findUser($flow['destination']);

        if ($user) {
            // Passwordless login. The code also proves the email.
            $user->forceFill(['email_verified_at' => now()])->save();

            Auth::login($user, remember: true);
            $request->session()->forget('auth_flow');
            $request->session()->regenerate();

            return response()->json([
                'next' => 'done',
                'redirect' => $this->afterAuthUrl($user),
            ]);
        }

        $flow['otp_verified'] = true;
        $request->session()->put('auth_flow', $flow);

        return response()->json(['next' => 'set-password']);
    }

    public function setPassword(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'password' => ['required', Rules\Password::defaults()],
        ]);

        $flow = $request->session()->get('auth_flow');

        if (! $flow || empty($flow['otp_verified'])) {
            return response()->json(['message' => 'Verify your code first, then set a password.'], 422);
        }

        if ($this->findUser($flow['destination'])) {
            return response()->json(['message' => 'This account already exists. Log in instead.'], 422);
        }

        $user = User::create([
            'name' => null,
            'email' => $flow['destination'],
            'phone_number' => null,
            'password' => Hash::make($validated['password']),
        ]);

        $user->forceFill(['email_verified_at' => now()])->save();

        if (Role::where('name', 'user')->exists()) {
            $user->assignRole('user');
        }

        Auth::login($user, remember: true);
        $request->session()->forget('auth_flow');
        $request->session()->regenerate();

        return response()->json([
            'next' => 'done',
            'redirect' => route('profile.complete'),
        ]);
    }

    /**
     * Email is the only identifier here. A channel field is still
     * accepted for older clients, but only "email" is valid now.
     */
    private function resolveIdentifier(Request $request): string
    {
        $validated = $request->validate([
            'channel' => ['nullable', Rule::in(['email'])],
            'identifier' => ['required', 'string', 'max:255'],
        ]);

        $email = strtolower(trim($validated['identifier']));

        if (! filter_var($email, FILTER_VALIDATE_EMAIL)) {
            throw \Illuminate\Validation\ValidationException::withMessages([
                'identifier' => 'Enter a valid email address.',
            ]);
        }

        return $email;
    }

    private function findUser(string $destination): ?User
    {
        return User::where('email', $destination)->first();
    }

    private function afterAuthUrl(User $user): string
    {
        if (empty($user->name) || empty($user->phone_verified_at)) {
            return route('profile.complete');
        }

        return route('home');
    }

    public static function mask(string $destination): string
    {
        [$name, $domain] = array_pad(explode('@', $destination, 2), 2, '');

        return substr($name, 0, 1).'•••@'.$domain;
    }
}
