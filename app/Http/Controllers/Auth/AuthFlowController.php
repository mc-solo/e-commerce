<?php

namespace App\Http\Controllers\Auth;

use App\Http\Controllers\Controller;
use App\Models\User;
use App\Services\Otp\OtpException;
use App\Services\Otp\OtpService;
use App\Support\EthiopianPhone;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Hash;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Rules;
use Spatie\Permission\Models\Role;

/**
 * Airbnb/Uber style combined auth: one identifier first, then the
 * flow branches. Existing account: password, or OTP login via
 * "Try another way". New account: OTP first, account is created
 * only after the code is verified, then set a password.
 */
class AuthFlowController extends Controller
{
    public function __construct(
        private OtpService $otpService,
    ) {}

    public function identifierCheck(Request $request): JsonResponse
    {
        [$channel, $destination] = $this->resolveIdentifier($request);

        return response()->json([
            'exists' => $this->findUser($channel, $destination) !== null,
            'channel' => $channel,
            'masked_destination' => self::mask($channel, $destination),
        ]);
    }

    public function otpStart(Request $request): JsonResponse
    {
        [$channel, $destination] = $this->resolveIdentifier($request);
        $exists = $this->findUser($channel, $destination) !== null;

        try {
            $this->otpService->sendToIdentifier($channel, $destination, $exists ? 'login' : 'register');
        } catch (OtpException $e) {
            return response()->json(['message' => $e->getMessage()], $e->getCode() === 429 ? 429 : 422);
        }

        $request->session()->put('auth_flow', [
            'channel' => $channel,
            'destination' => $destination,
            'exists' => $exists,
            'otp_verified' => false,
        ]);

        return response()->json([
            'exists' => $exists,
            'channel' => $channel,
            'masked_destination' => self::mask($channel, $destination),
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
            return response()->json(['message' => 'Start again with your phone number or email.'], 422);
        }

        try {
            $this->otpService->verifyIdentifierCode($flow['channel'], $flow['destination'], $validated['code']);
        } catch (OtpException $e) {
            return response()->json(['message' => $e->getMessage()], 422);
        }

        $user = $this->findUser($flow['channel'], $flow['destination']);

        if ($user) {
            // Passwordless login. The code also proves the contact.
            if ($flow['channel'] === 'phone') {
                $user->forceFill(['phone_verified_at' => now()])->save();
            } else {
                $user->forceFill(['email_verified_at' => now()])->save();
            }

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

        if ($this->findUser($flow['channel'], $flow['destination'])) {
            return response()->json(['message' => 'This account already exists. Log in instead.'], 422);
        }

        $user = User::create([
            'name' => null,
            'email' => $flow['channel'] === 'email' ? $flow['destination'] : null,
            'phone_number' => $flow['channel'] === 'phone' ? $flow['destination'] : null,
            'password' => Hash::make($validated['password']),
        ]);

        if ($flow['channel'] === 'phone') {
            $user->forceFill(['phone_verified_at' => now()])->save();
        } else {
            $user->forceFill(['email_verified_at' => now()])->save();
        }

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
     * @return array{0: string, 1: string} channel (phone|email), normalized destination
     */
    private function resolveIdentifier(Request $request): array
    {
        $validated = $request->validate([
            'channel' => ['required', Rule::in(['phone', 'email'])],
            'identifier' => ['required', 'string', 'max:255'],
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

            return [$channel, $phone];
        }

        $email = strtolower($identifier);

        if (! filter_var($email, FILTER_VALIDATE_EMAIL)) {
            throw \Illuminate\Validation\ValidationException::withMessages([
                'identifier' => 'Enter a valid email address.',
            ]);
        }

        return [$channel, $email];
    }

    private function findUser(string $channel, string $destination): ?User
    {
        return $channel === 'phone'
            ? User::where('phone_number', $destination)->first()
            : User::where('email', $destination)->first();
    }

    private function afterAuthUrl(User $user): string
    {
        if (empty($user->name) || empty($user->email) || empty($user->phone_number)) {
            return route('profile.complete');
        }

        return route('home');
    }

    public static function mask(string $channel, string $destination): string
    {
        if ($channel === 'phone') {
            // +251912345678 -> +251 91 ••• ••78
            return substr($destination, 0, 4).' '.substr($destination, 4, 2).' ••• ••'.substr($destination, -2);
        }

        [$name, $domain] = array_pad(explode('@', $destination, 2), 2, '');

        return substr($name, 0, 1).'•••@'.$domain;
    }
}
