<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Resources\ReportResource;
use App\Models\Product;
use App\Models\Report;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\ValidationException;

/** Report a listing or a seller. Suspended accounts are blocked by middleware. */
class ReportController extends Controller
{
    public function reportProduct(Request $request, Product $product): JsonResponse
    {
        if (! $request->user()->canDo('reports.create')) {
            return response()->json(['message' => 'Forbidden.'], 403);
        }
        if ($product->user_id === $request->user()->id) {
            throw ValidationException::withMessages([
                'reason' => ['You cannot report your own listing.'],
            ]);
        }

        $validated = $this->validateReport($request);
        $report = Report::create([
            'reporter_id' => $request->user()->id,
            'product_id' => $product->id,
            'reported_user_id' => $product->user_id,
            'reason' => $validated['reason'],
            'details' => $validated['details'] ?? null,
            'status' => 'open',
        ]);

        return response()->json([
            'data' => new ReportResource($report->load(['reporter', 'product', 'reportedUser'])),
            'message' => 'Report sent. Our team will review it.',
        ], 201);
    }

    public function reportUser(Request $request, User $user): JsonResponse
    {
        if (! $request->user()->canDo('reports.create')) {
            return response()->json(['message' => 'Forbidden.'], 403);
        }
        if ($user->id === $request->user()->id) {
            throw ValidationException::withMessages([
                'reason' => ['You cannot report yourself.'],
            ]);
        }

        $validated = $this->validateReport($request);
        $report = Report::create([
            'reporter_id' => $request->user()->id,
            'product_id' => null,
            'reported_user_id' => $user->id,
            'reason' => $validated['reason'],
            'details' => $validated['details'] ?? null,
            'status' => 'open',
        ]);

        return response()->json([
            'data' => new ReportResource($report->load(['reporter', 'reportedUser'])),
            'message' => 'Report sent. Our team will review it.',
        ], 201);
    }

    private function validateReport(Request $request): array
    {
        return $request->validate([
            'reason' => ['required', 'string', 'max:255'],
            'details' => ['nullable', 'string', 'max:2000'],
        ]);
    }
}
