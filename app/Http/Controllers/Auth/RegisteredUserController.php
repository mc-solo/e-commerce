<?php

namespace App\Http\Controllers\Auth;

use App\Http\Controllers\Controller;
use App\Services\Auth\RegistrationService;
use Illuminate\Auth\Events\Registered;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Inertia\Inertia;
use Inertia\Response;

class RegisteredUserController extends Controller
{
    public function create(): Response
    {
        return Inertia::render('auth/register');
    }

    /**
     * Minimal signup: channel (phone|email) + identifier + password.
     * Name and the other identifier are asked after OTP verification
     * on the complete-profile page. Old payload still accepted.
     */
    public function store(Request $request, RegistrationService $registration): RedirectResponse
    {
        ['user' => $user, 'otp_channel' => $otpChannel] = $registration->register($request);

        event(new Registered($user));

        Auth::login($user);

        return to_route('otp.verify')->with('otp_channel', $otpChannel);
    }
}
