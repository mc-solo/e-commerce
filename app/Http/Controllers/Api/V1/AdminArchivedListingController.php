<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Models\ArchivedListing;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/** Staff-only text metadata of ads removed after 30 days. */
class AdminArchivedListingController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        if (! $request->user()?->isStaff()) {
            return response()->json(['message' => 'Staff only.'], 403);
        }

        $validated = $request->validate([
            'q' => 'nullable|string|max:255',
            'page' => 'nullable|integer|min:1',
            'per_page' => 'nullable|integer|min:1|max:50',
        ]);
        $q = trim((string) ($validated['q'] ?? ''));

        $paginator = ArchivedListing::query()
            ->when($q !== '', fn ($query) => $query->where(fn ($w) => $w
                ->where('title', 'like', "%{$q}%")
                ->orWhere('poster_name', 'like', "%{$q}%")
                ->orWhere('poster_phone', 'like', "%{$q}%")
                ->orWhere('public_id', 'like', "%{$q}%")))
            ->latest('removed_at')
            ->paginate($validated['per_page'] ?? 20, ['*'], 'page', $validated['page'] ?? 1);

        return response()->json([
            'data' => $paginator->items(),
            'meta' => [
                'current_page' => $paginator->currentPage(),
                'per_page' => $paginator->perPage(),
                'total' => $paginator->total(),
                'last_page' => $paginator->lastPage(),
            ],
        ]);
    }
}
