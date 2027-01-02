<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Resources\ProductResource;
use App\Http\Resources\ReportResource;
use App\Http\Resources\StaffUserResource;
use App\Models\Product;
use App\Models\Report;
use App\Models\User;
use App\Support\Moderation;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

/**
 * Moderator and admin queue: reports, listing moderation, and
 * warn or suspend. Every action is audit-logged by
 * App\Support\Moderation. Moderators only see and act on
 * regular users; admins see everyone.
 */
class ModerationController extends Controller
{
    public function reports(Request $request): JsonResponse
    {
        if (! $request->user()->canDo('reports.review')) {
            return $this->forbidden();
        }

        $validated = $request->validate([
            'status' => ['nullable', Rule::in(Report::STATUSES)],
            'page' => 'nullable|integer|min:1',
            'per_page' => 'nullable|integer|min:1|max:50',
        ]);

        $paginator = Report::query()
            ->with(['reporter', 'product', 'reportedUser'])
            ->when($validated['status'] ?? null, fn ($q, $status) => $q->where('status', $status))
            ->latest()
            ->paginate($validated['per_page'] ?? 20, ['*'], 'page', $validated['page'] ?? 1);

        return response()->json([
            'data' => ReportResource::collection($paginator->items()),
            'meta' => $this->meta($paginator),
        ]);
    }

    public function updateReport(Request $request, Report $report): JsonResponse
    {
        if (! $request->user()->canDo('reports.review')) {
            return $this->forbidden();
        }

        $validated = $request->validate([
            'status' => ['required', Rule::in(Report::STATUSES)],
            'resolution' => ['nullable', 'string', 'max:2000'],
        ]);

        $report = Moderation::reviewReport($request->user(), $report, $validated['status'], $validated['resolution'] ?? null);

        return response()->json([
            'data' => new ReportResource($report->load(['reporter', 'product', 'reportedUser'])),
        ]);
    }

    public function hideProduct(Request $request, Product $product): JsonResponse
    {
        return $this->moderateProduct($request, $product, 'hide');
    }

    public function removeProduct(Request $request, Product $product): JsonResponse
    {
        return $this->moderateProduct($request, $product, 'remove');
    }

    public function restoreProduct(Request $request, Product $product): JsonResponse
    {
        return $this->moderateProduct($request, $product, 'restore');
    }

    private function moderateProduct(Request $request, Product $product, string $action): JsonResponse
    {
        if (! $request->user()->canDo('listings.moderate')) {
            return $this->forbidden();
        }

        $validated = $request->validate([
            'reason' => [$action === 'restore' ? 'nullable' : 'required', 'string', 'max:2000'],
        ]);

        $product = match ($action) {
            'hide' => Moderation::hideListing($request->user(), $product, $validated['reason']),
            'remove' => Moderation::removeListing($request->user(), $product, $validated['reason']),
            default => Moderation::restoreListing($request->user(), $product, $validated['reason'] ?? null),
        };
        $product->load(['images', 'user', 'category', 'subcategory.category']);

        return response()->json(['data' => new ProductResource($product)]);
    }

    public function users(Request $request): JsonResponse
    {
        if (! $request->user()->canDo('users.warn') && ! $request->user()->canDo('users.suspend')) {
            return $this->forbidden();
        }

        $validated = $request->validate([
            'q' => 'nullable|string|max:255',
            'page' => 'nullable|integer|min:1',
            'per_page' => 'nullable|integer|min:1|max:50',
        ]);
        $q = trim((string) ($validated['q'] ?? ''));

        $query = User::query()->with('roles')->withCount('products')
            ->when($q !== '', fn ($query) => $query->where(fn ($w) => $w
                ->where('name', 'like', "%{$q}%")
                ->orWhere('email', 'like', "%{$q}%")
                ->orWhere('phone_number', 'like', "%{$q}%")));

        // Moderators see regular users only. Admins see everyone.
        if (! $request->user()->isAdmin()) {
            $query->whereDoesntHave('roles', fn ($r) => $r->whereIn('name', ['admin', 'master_admin', 'moderator']));
        }

        $paginator = $query->latest()->paginate($validated['per_page'] ?? 20, ['*'], 'page', $validated['page'] ?? 1);

        return response()->json([
            'data' => StaffUserResource::collection($paginator->items()),
            'meta' => $this->meta($paginator),
        ]);
    }

    public function warnUser(Request $request, User $user): JsonResponse
    {
        if (! $request->user()->canDo('users.warn')) {
            return $this->forbidden();
        }
        $validated = $request->validate(['reason' => ['required', 'string', 'max:2000']]);
        $user = Moderation::warnUser($request->user(), $user, $validated['reason']);

        return response()->json(['data' => new StaffUserResource($user->load('roles'))]);
    }

    public function suspendUser(Request $request, User $user): JsonResponse
    {
        if (! $request->user()->canDo('users.suspend')) {
            return $this->forbidden();
        }
        $validated = $request->validate(['reason' => ['required', 'string', 'max:2000']]);
        $user = Moderation::suspendUser($request->user(), $user, $validated['reason']);

        return response()->json(['data' => new StaffUserResource($user->load('roles'))]);
    }

    public function unsuspendUser(Request $request, User $user): JsonResponse
    {
        if (! $request->user()->canDo('users.suspend')) {
            return $this->forbidden();
        }
        $validated = $request->validate(['reason' => ['nullable', 'string', 'max:2000']]);
        $user = Moderation::unsuspendUser($request->user(), $user, $validated['reason'] ?? null);

        return response()->json(['data' => new StaffUserResource($user->load('roles'))]);
    }

    private function forbidden(): JsonResponse
    {
        return response()->json(['message' => 'Forbidden.'], 403);
    }

    private function meta($paginator): array
    {
        return [
            'current_page' => $paginator->currentPage(),
            'per_page' => $paginator->perPage(),
            'total' => $paginator->total(),
            'last_page' => $paginator->lastPage(),
        ];
    }
}
