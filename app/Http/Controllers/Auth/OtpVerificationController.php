<?php

namespace App\Http\Controllers\Auth;

use App\Http\Controllers\Controller;
use App\Services\Otp\OtpException;
use App\Services\Otp\OtpService;
use App\Support\AfterAuthRedirect;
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
            return redirect()->to(AfterAuthRedirect::intendedOrHome($request));
        }

        return Inertia::render('auth/verify-otp', [
            'email' => $user->email,
            'status' => $request->session()->get('status'),
        ]);
    }

    public function send(Request $request): RedirectResponse
    {
        $request->validate([
            'channel' => ['nullable', Rule::in(['email'])],
        ]);

        try {
            $this->otpService->send($request->user());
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

        if (empty($user->name) || empty($user->phone_verified_at)) {
            return redirect()->route('profile.complete');
        }

        return redirect()->to(AfterAuthRedirect::intendedOrHome($request));
    }
}
