<?php

namespace App\Http\Controllers\Auth;

use App\Http\Controllers\Controller;
use App\Models\OtpCode;
use App\Services\Otp\OtpException;
use App\Services\Otp\OtpService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

class OtpVerificationController extends Controller
{
    public function __construct(
        private OtpService $otpService,
    ) {}

    public function show(Request $request): Response|RedirectResponse
    {
        $user = $request->user();

        if ($user->hasVerifiedContact()) {
            return redirect()->route('home');
        }

        $defaultChannel = $request->session()->get('otp_channel')
            ?? ($user->phone_number ? OtpCode::CHANNEL_SMS : OtpCode::CHANNEL_EMAIL);

        return Inertia::render('auth/verify-otp', [
            'email' => $user->email,
            'phoneNumber' => $user->phone_number,
            'defaultChannel' => $defaultChannel,
            'status' => $request->session()->get('status'),
        ]);
    }

    public function send(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'channel' => ['required', Rule::in([OtpCode::CHANNEL_EMAIL, OtpCode::CHANNEL_SMS])],
        ]);

        try {
            $this->otpService->send($request->user(), $validated['channel']);
        } catch (OtpException $e) {
            return back()->withErrors(['channel' => $e->getMessage()]);
        }

        return back()->with('status', 'code-sent');
    }

    public function verify(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'code' => ['required', 'string', 'size:6'],
        ]);

        try {
            $this->otpService->verify($request->user(), $validated['code']);
        } catch (OtpException $e) {
            return back()->withErrors(['code' => $e->getMessage()]);
        }

        $user = $request->user();

        if (empty($user->name) || empty($user->email) || empty($user->phone_number)) {
            return redirect()->route('profile.complete');
        }

        return redirect()->intended(route('home'));
    }
}
