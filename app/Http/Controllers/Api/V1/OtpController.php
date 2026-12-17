<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Resources\UserResource;
use App\Models\OtpCode;
use App\Services\Otp\OtpException;
use App\Services\Otp\OtpService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

class OtpController extends Controller
{
    public function __construct(
        private OtpService $otpService,
    ) {}

    public function send(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'channel' => ['required', Rule::in([OtpCode::CHANNEL_EMAIL, OtpCode::CHANNEL_SMS])],
        ]);

        try {
            $this->otpService->send($request->user(), $validated['channel']);
        } catch (OtpException $e) {
            if ($e->statusCode === 429) {
                return response()->json(['message' => $e->getMessage()], 429);
            }

            throw ValidationException::withMessages(['channel' => [$e->getMessage()]]);
        }

        return response()->json([
            'message' => 'Verification code sent.',
            'data' => [
                'channel' => $validated['channel'],
                'expires_in_minutes' => OtpService::EXPIRY_MINUTES,
            ],
        ]);
    }

    public function verify(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'code' => ['required', 'string', 'size:6'],
        ]);

        try {
            $channel = $this->otpService->verify($request->user(), $validated['code']);
        } catch (OtpException $e) {
            throw ValidationException::withMessages(['code' => [$e->getMessage()]]);
        }

        return response()->json([
            'message' => 'Account verified.',
            'data' => [
                'channel' => $channel,
                'user' => new UserResource($request->user()->fresh()),
            ],
        ]);
    }
}
