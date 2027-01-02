<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Resources\ProductResource;
use App\Models\Announcement;
use App\Models\AuditLog;
use App\Models\Category;
use App\Models\PlatformSetting;
use App\Models\Product;
use App\Models\Subcategory;
use App\Support\Analytics;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

/**
 * Admin platform management: categories, settings,
 * announcements, featured listings, analytics, audit log, and
 * permanent listing delete or restore. Every write is
 * audit-logged. Analytics are real counts only; there is no
 * payment system, so no revenue or order numbers exist.
 */
class AdminController extends Controller
{
    // Categories -------------------------------------------------

    public function categories(Request $request): JsonResponse
    {
        if ($deny = $this->denyUnless($request, 'categories.manage')) {
            return $deny;
        }

        return response()->json(['data' => Category::with('subcategories')->orderBy('position')->orderBy('id')->get()
            ->map(fn ($category) => $this->categoryPayload($category))->all()]);
    }

    public function storeCategory(Request $request): JsonResponse
    {
        if ($deny = $this->denyUnless($request, 'categories.manage')) {
            return $deny;
        }
        $validated = $this->validateCategory($request);
        $category = Category::create($validated);
        AuditLog::record($request->user(), 'category.created', $category);

        return response()->json(['data' => $this->categoryPayload($category)], 201);
    }

    public function updateCategory(Request $request, Category $category): JsonResponse
    {
        if ($deny = $this->denyUnless($request, 'categories.manage')) {
            return $deny;
        }
        $category->update($this->validateCategory($request, $category));
        AuditLog::record($request->user(), 'category.updated', $category);

        return response()->json(['data' => $this->categoryPayload($category->refresh())]);
    }

    public function destroyCategory(Request $request, Category $category): JsonResponse
    {
        if ($deny = $this->denyUnless($request, 'categories.manage')) {
            return $deny;
        }
        if ($category->products()->withTrashed()->exists()) {
            throw ValidationException::withMessages([
                'category' => ['This category still has listings. Move or remove them before deleting it.'],
            ]);
        }
        $category->subcategories()->delete();
        $category->delete();
        AuditLog::record($request->user(), 'category.deleted', $category);

        return response()->json(['message' => 'Category deleted.']);
    }

    public function storeSubcategory(Request $request, Category $category): JsonResponse
    {
        if ($deny = $this->denyUnless($request, 'categories.manage')) {
            return $deny;
        }
        // Issue #97: the six categories without subcategories
        // cannot gain one through admin either.
        if ($category->forbidsSubcategory()) {
            throw ValidationException::withMessages([
                'category' => [$category->name.' does not use subcategories. Only Electronics, Automotives and Houses have subcategories.'],
            ]);
        }
        $validated = $this->validateSubcategory($request);
        $subcategory = $category->subcategories()->create($validated);
        AuditLog::record($request->user(), 'subcategory.created', $subcategory, null, ['category_id' => $category->id]);

        return response()->json(['data' => $this->subcategoryPayload($subcategory)], 201);
    }

    public function updateSubcategory(Request $request, Subcategory $subcategory): JsonResponse
    {
        if ($deny = $this->denyUnless($request, 'categories.manage')) {
            return $deny;
        }
        $subcategory->update($this->validateSubcategory($request, $subcategory));
        AuditLog::record($request->user(), 'subcategory.updated', $subcategory);

        return response()->json(['data' => $this->subcategoryPayload($subcategory->refresh())]);
    }

    public function destroySubcategory(Request $request, Subcategory $subcategory): JsonResponse
    {
        if ($deny = $this->denyUnless($request, 'categories.manage')) {
            return $deny;
        }
        if ($subcategory->products()->withTrashed()->exists()) {
            throw ValidationException::withMessages([
                'subcategory' => ['This subcategory still has listings. Move or remove them before deleting it.'],
            ]);
        }
        $subcategory->delete();
        AuditLog::record($request->user(), 'subcategory.deleted', $subcategory);

        return response()->json(['message' => 'Subcategory deleted.']);
    }

    private function validateCategory(Request $request, ?Category $category = null): array
    {
        $validated = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'slug' => ['nullable', 'string', 'max:255', Rule::unique('categories', 'slug')->ignore($category?->id)],
            'description' => ['nullable', 'string', 'max:2000'],
            'icon' => ['nullable', 'string', 'max:255'],
            'is_active' => ['nullable', 'boolean'],
            'position' => ['nullable', 'integer', 'min:0'],
        ]);
        $validated['slug'] = $validated['slug'] ?? Str::slug($validated['name']).'-'.Str::lower(Str::random(4));
        $validated['is_active'] = $validated['is_active'] ?? true;
        $validated['position'] = $validated['position'] ?? 0;

        return $validated;
    }

    private function validateSubcategory(Request $request, ?Subcategory $subcategory = null): array
    {
        $validated = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'slug' => ['nullable', 'string', 'max:255', Rule::unique('subcategories', 'slug')->ignore($subcategory?->id)],
            'description' => ['nullable', 'string', 'max:2000'],
            'icon' => ['nullable', 'string', 'max:255'],
            'is_active' => ['nullable', 'boolean'],
            'position' => ['nullable', 'integer', 'min:0'],
        ]);
        $validated['slug'] = $validated['slug'] ?? Str::slug($validated['name']).'-'.Str::lower(Str::random(4));
        $validated['is_active'] = $validated['is_active'] ?? true;
        $validated['position'] = $validated['position'] ?? 0;

        return $validated;
    }

    private function categoryPayload(Category $category): array
    {
        return [
            'id' => $category->id,
            'name' => $category->name,
            'slug' => $category->slug,
            'description' => $category->description,
            'icon' => $category->icon,
            'is_active' => (bool) $category->is_active,
            'position' => (int) $category->position,
            'has_subcategories' => $category->hasSubcategories(),
            'subcategories' => $category->forbidsSubcategory()
                ? []
                : $category->subcategories->map(fn ($s) => $this->subcategoryPayload($s))->all(),
        ];
    }

    private function subcategoryPayload(Subcategory $subcategory): array
    {
        return [
            'id' => $subcategory->id,
            'category_id' => $subcategory->category_id,
            'name' => $subcategory->name,
            'slug' => $subcategory->slug,
            'description' => $subcategory->description,
            'icon' => $subcategory->icon,
            'is_active' => (bool) $subcategory->is_active,
            'position' => (int) $subcategory->position,
        ];
    }

    // Settings ---------------------------------------------------

    public function settings(Request $request): JsonResponse
    {
        if ($deny = $this->denyUnless($request, 'settings.manage')) {
            return $deny;
        }

        return response()->json(['data' => ['settings' => PlatformSetting::allAsArray()]]);
    }

    public function updateSettings(Request $request): JsonResponse
    {
        if ($deny = $this->denyUnless($request, 'settings.manage')) {
            return $deny;
        }

        $validated = $request->validate([
            'settings' => ['required', 'array'],
            'settings.*' => ['nullable'],
        ]);
        foreach (array_keys($validated['settings']) as $key) {
            if (! is_string($key) || ! preg_match('/^[a-zA-Z0-9._-]+$/', $key)) {
                throw ValidationException::withMessages([
                    'settings' => ['Setting keys may use letters, numbers, dots, dashes and underscores.'],
                ]);
            }
        }

        PlatformSetting::setMany($validated['settings']);
        AuditLog::record($request->user(), 'settings.updated', null, null, [
            'keys' => array_keys($validated['settings']),
        ]);

        return response()->json(['data' => ['settings' => PlatformSetting::allAsArray()]]);
    }

    // Announcements ----------------------------------------------

    /** Public: active announcements inside their window only. */
    public function announcements(): JsonResponse
    {
        $announcements = Announcement::activeNow()->latest()->get()
            ->map(fn (Announcement $a) => $this->announcementPayload($a))->all();

        return response()->json(['data' => $announcements]);
    }

    public function adminAnnouncements(Request $request): JsonResponse
    {
        if ($deny = $this->denyUnless($request, 'announcements.manage')) {
            return $deny;
        }

        return response()->json([
            'data' => Announcement::latest()->get()->map(fn (Announcement $a) => $this->announcementPayload($a))->all(),
        ]);
    }

    public function storeAnnouncement(Request $request): JsonResponse
    {
        if ($deny = $this->denyUnless($request, 'announcements.manage')) {
            return $deny;
        }
        $validated = $this->validateAnnouncement($request);
        $announcement = Announcement::create([...$validated, 'created_by' => $request->user()->id]);
        AuditLog::record($request->user(), 'announcement.created', $announcement);

        return response()->json(['data' => $this->announcementPayload($announcement)], 201);
    }

    public function updateAnnouncement(Request $request, Announcement $announcement): JsonResponse
    {
        if ($deny = $this->denyUnless($request, 'announcements.manage')) {
            return $deny;
        }
        $announcement->update($this->validateAnnouncement($request, partial: true));
        AuditLog::record($request->user(), 'announcement.updated', $announcement);

        return response()->json(['data' => $this->announcementPayload($announcement->refresh())]);
    }

    public function destroyAnnouncement(Request $request, Announcement $announcement): JsonResponse
    {
        if ($deny = $this->denyUnless($request, 'announcements.manage')) {
            return $deny;
        }
        $announcement->delete();
        AuditLog::record($request->user(), 'announcement.deleted', $announcement);

        return response()->json(['message' => 'Announcement deleted.']);
    }

    private function validateAnnouncement(Request $request, bool $partial = false): array
    {
        $required = $partial ? 'sometimes' : 'required';

        return $request->validate([
            'title' => [$required, 'string', 'max:255'],
            'body' => [$required, 'string', 'max:5000'],
            'is_active' => ['nullable', 'boolean'],
            'starts_at' => ['nullable', 'date'],
            'ends_at' => ['nullable', 'date', 'after_or_equal:starts_at'],
        ]);
    }

    private function announcementPayload(Announcement $announcement): array
    {
        return [
            'id' => $announcement->id,
            'title' => $announcement->title,
            'body' => $announcement->body,
            'is_active' => (bool) $announcement->is_active,
            'starts_at' => $announcement->starts_at?->toIso8601String(),
            'ends_at' => $announcement->ends_at?->toIso8601String(),
            'created_by' => $announcement->created_by,
            'created_at' => $announcement->created_at?->toIso8601String(),
        ];
    }

    // Featured, analytics, audit, listing delete or restore ------

    public function featureProduct(Request $request, Product $product): JsonResponse
    {
        if ($deny = $this->denyUnless($request, 'listings.feature')) {
            return $deny;
        }
        $validated = $request->validate(['featured' => ['required', 'boolean']]);

        $product->forceFill([
            'is_featured' => $validated['featured'],
            'featured_at' => $validated['featured'] ? now() : null,
        ])->save();
        AuditLog::record($request->user(), $validated['featured'] ? 'listing.featured' : 'listing.unfeatured', $product);
        $product->load(['images', 'user', 'category', 'subcategory.category']);

        return response()->json(['data' => new ProductResource($product)]);
    }

    public function analytics(Request $request): JsonResponse
    {
        if ($deny = $this->denyUnless($request, 'analytics.view')) {
            return $deny;
        }

        return response()->json(['data' => Analytics::platform()]);
    }

    public function auditLogs(Request $request): JsonResponse
    {
        if ($deny = $this->denyUnless($request, 'audit.view')) {
            return $deny;
        }

        $validated = $request->validate([
            'action' => 'nullable|string|max:255',
            'page' => 'nullable|integer|min:1',
            'per_page' => 'nullable|integer|min:1|max:50',
        ]);

        $paginator = AuditLog::query()->with('actor')
            ->when($validated['action'] ?? null, fn ($q, $action) => $q->where('action', $action))
            ->latest()
            ->paginate($validated['per_page'] ?? 20, ['*'], 'page', $validated['page'] ?? 1);

        return response()->json([
            'data' => collect($paginator->items())->map(fn (AuditLog $log) => [
                'id' => $log->id,
                'actor' => $log->actor ? ['id' => $log->actor->id, 'name' => $log->actor->name] : null,
                'actor_id' => $log->actor_id,
                'action' => $log->action,
                'subject_type' => $log->subject_type,
                'subject_id' => $log->subject_id,
                'reason' => $log->reason,
                'metadata' => $log->metadata,
                'created_at' => $log->created_at?->toIso8601String(),
            ])->all(),
            'meta' => [
                'current_page' => $paginator->currentPage(),
                'per_page' => $paginator->perPage(),
                'total' => $paginator->total(),
                'last_page' => $paginator->lastPage(),
            ],
        ]);
    }

    /** Permanent listing delete (admin). Live or trashed rows. */
    public function forceDestroyProduct(Request $request, int $product): JsonResponse
    {
        if ($deny = $this->denyUnless($request, 'listings.force-delete')) {
            return $deny;
        }
        $product = Product::withTrashed()->find($product);
        if (! $product) {
            return response()->json(['message' => 'Not found.'], 404);
        }
        $snapshot = ['title' => $product->title, 'owner_id' => $product->user_id, 'public_id' => $product->public_id];
        $product->forceDelete();
        AuditLog::record($request->user(), 'listing.force_deleted', $product, null, $snapshot);

        return response()->json(['message' => 'Listing permanently deleted.']);
    }

    /** Restore a soft-deleted listing (admin). */
    public function restoreProduct(Request $request, int $id): JsonResponse
    {
        if ($deny = $this->denyUnless($request, 'listings.restore')) {
            return $deny;
        }
        $product = Product::onlyTrashed()->find($id);
        if (! $product) {
            return response()->json(['message' => 'Not found.'], 404);
        }
        $product->restore();
        AuditLog::record($request->user(), 'listing.restored_from_trash', $product);
        $product->load(['images', 'user', 'category', 'subcategory.category']);

        return response()->json(['data' => new ProductResource($product->refresh())]);
    }

    private function denyUnless(Request $request, string $permission): ?JsonResponse
    {
        return $request->user()->canDo($permission)
            ? null
            : response()->json(['message' => 'Forbidden.'], 403);
    }
}
