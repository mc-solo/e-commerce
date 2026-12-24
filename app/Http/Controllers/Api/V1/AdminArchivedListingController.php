<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Models\ArchivedListing;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/**
 * Staff-only text metadata of ads removed after 30 days.
 * Admins (archived.view-full) see poster contact details.
 * Moderators (archived.view-metadata) see the metadata with
 * poster phone, email and Telegram username stripped.
 */
class AdminArchivedListingController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $user = $request->user();
        $full = $user->canDo('archived.view-full');
        if (! $full && ! $user->canDo('archived.view-metadata')) {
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
                ->when($full, fn ($w) => $w->orWhere('poster_phone', 'like', "%{$q}%")
                    ->orWhere('poster_email', 'like', "%{$q}%"))
                ->orWhere('public_id', 'like', "%{$q}%")))
            ->latest('removed_at')
            ->paginate($validated['per_page'] ?? 20, ['*'], 'page', $validated['page'] ?? 1);

        $items = collect($paginator->items())->map(function (ArchivedListing $row) use ($full) {
            $data = $row->toArray();
            if (! $full) {
                $data['poster_phone'] = null;
                $data['poster_email'] = null;
                $data['poster_telegram_username'] = null;
            }

            return $data;
        })->all();

        return response()->json([
            'data' => $items,
            'meta' => [
                'current_page' => $paginator->currentPage(),
                'per_page' => $paginator->perPage(),
                'total' => $paginator->total(),
                'last_page' => $paginator->lastPage(),
            ],
        ]);
    }
}
