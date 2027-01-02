<?php

namespace App\Http\Controllers\MasterAdmin;

use App\Http\Controllers\Controller;
use App\Models\Announcement;
use App\Models\AuditLog;
use App\Models\Category;
use App\Models\PlatformSetting;
use App\Models\Product;
use App\Models\Subcategory;
use Illuminate\Http\Request;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Inertia\Inertia;

/**
 * Admin platform pages: categories, settings with announcements
 * and featured listings, and the audit log. Writes mirror the
 * admin API and are audit-logged the same way.
 */
class AdminPlatformController extends Controller
{
    public function categories(Request $request)
    {
        $this->authorizePermission($request, 'categories.manage');

        $categories = Category::with(['subcategories' => fn ($q) => $q->withCount('products')])
            ->withCount('products')
            ->orderBy('position')->orderBy('name')
            ->get()
            ->map(fn (Category $category) => [
                'id' => $category->id,
                'name' => $category->name,
                'slug' => $category->slug,
                'icon' => $category->icon,
                'is_active' => (bool) $category->is_active,
                'position' => (int) $category->position,
                'products_count' => $category->products_count,
                // Issue #97: admin UI hides add-subcategory
                // for the six categories without subcategories.
                'has_subcategories' => $category->hasSubcategories(),
                'subcategories' => ($category->forbidsSubcategory() ? collect() : $category->subcategories)->map(fn (Subcategory $sub) => [
                    'id' => $sub->id,
                    'category_id' => $sub->category_id,
                    'name' => $sub->name,
                    'slug' => $sub->slug,
                    'icon' => $sub->icon,
                    'is_active' => (bool) $sub->is_active,
                    'position' => (int) $sub->position,
                    'products_count' => $sub->products_count,
                ])->all(),
            ])->all();

        return Inertia::render('MasterAdmin/categories', ['categories' => $categories]);
    }

    public function storeCategory(Request $request)
    {
        $this->authorizePermission($request, 'categories.manage');
        $category = Category::create($this->validateCategory($request));
        AuditLog::record($request->user(), 'category.created', $category);

        return back()->with('success', 'Category created.');
    }

    public function updateCategory(Request $request, Category $category)
    {
        $this->authorizePermission($request, 'categories.manage');
        $category->update($this->validateCategory($request, $category));
        AuditLog::record($request->user(), 'category.updated', $category);

        return back()->with('success', 'Category updated.');
    }

    public function destroyCategory(Request $request, Category $category)
    {
        $this->authorizePermission($request, 'categories.manage');
        if ($category->products()->withTrashed()->exists()) {
            return back()->with('error', 'This category still has listings. Move or remove them before deleting it.');
        }
        $category->subcategories()->delete();
        $category->delete();
        AuditLog::record($request->user(), 'category.deleted', $category);

        return back()->with('success', 'Category deleted.');
    }

    public function storeSubcategory(Request $request, Category $category)
    {
        $this->authorizePermission($request, 'categories.manage');
        // Issue #97: same guard as the admin API.
        if ($category->forbidsSubcategory()) {
            return back()->withErrors([
                'category' => $category->name.' does not use subcategories. Only Electronics, Automotives and Houses have subcategories.',
            ]);
        }
        $subcategory = $category->subcategories()->create($this->validateSubcategory($request));
        AuditLog::record($request->user(), 'subcategory.created', $subcategory, null, ['category_id' => $category->id]);

        return back()->with('success', 'Subcategory created.');
    }

    public function updateSubcategory(Request $request, Subcategory $subcategory)
    {
        $this->authorizePermission($request, 'categories.manage');
        $subcategory->update($this->validateSubcategory($request, $subcategory));
        AuditLog::record($request->user(), 'subcategory.updated', $subcategory);

        return back()->with('success', 'Subcategory updated.');
    }

    public function destroySubcategory(Request $request, Subcategory $subcategory)
    {
        $this->authorizePermission($request, 'categories.manage');
        if ($subcategory->products()->withTrashed()->exists()) {
            return back()->with('error', 'This subcategory still has listings. Move or remove them before deleting it.');
        }
        $subcategory->delete();
        AuditLog::record($request->user(), 'subcategory.deleted', $subcategory);

        return back()->with('success', 'Subcategory deleted.');
    }

    public function settings(Request $request)
    {
        $this->authorizePermission($request, 'settings.manage');

        $featured = Product::query()
            ->where('is_active', true)->notExpired()
            ->orderByDesc('is_featured')->latest()
            ->limit(30)
            ->get(['id', 'title', 'slug', 'price', 'is_featured', 'moderation_status', 'sold_at'])
            ->map(fn (Product $product) => [
                'id' => $product->id,
                'title' => $product->title,
                'url' => $product->url,
                'price' => (float) $product->price,
                'is_featured' => (bool) $product->is_featured,
                'moderation_status' => $product->moderation_status,
                'is_sold' => $product->sold_at !== null,
            ])->all();

        return Inertia::render('MasterAdmin/settings', [
            'settings' => PlatformSetting::allAsArray(),
            'announcements' => Announcement::latest()->get()->map(fn (Announcement $a) => [
                'id' => $a->id,
                'title' => $a->title,
                'body' => $a->body,
                'is_active' => (bool) $a->is_active,
                'starts_at' => $a->starts_at?->toIso8601String(),
                'ends_at' => $a->ends_at?->toIso8601String(),
            ])->all(),
            'listings' => $featured,
        ]);
    }

    public function updateSettings(Request $request)
    {
        $this->authorizePermission($request, 'settings.manage');
        $validated = $request->validate([
            'settings' => ['required', 'array'],
            'settings.*' => ['nullable'],
        ]);

        PlatformSetting::setMany($validated['settings']);
        AuditLog::record($request->user(), 'settings.updated', null, null, [
            'keys' => array_keys($validated['settings']),
        ]);

        return back()->with('success', 'Settings saved.');
    }

    public function storeAnnouncement(Request $request)
    {
        $this->authorizePermission($request, 'announcements.manage');
        $announcement = Announcement::create([
            ...$this->validateAnnouncement($request),
            'created_by' => $request->user()->id,
        ]);
        AuditLog::record($request->user(), 'announcement.created', $announcement);

        return back()->with('success', 'Announcement created.');
    }

    public function updateAnnouncement(Request $request, Announcement $announcement)
    {
        $this->authorizePermission($request, 'announcements.manage');
        $announcement->update($this->validateAnnouncement($request, partial: true));
        AuditLog::record($request->user(), 'announcement.updated', $announcement);

        return back()->with('success', 'Announcement updated.');
    }

    public function destroyAnnouncement(Request $request, Announcement $announcement)
    {
        $this->authorizePermission($request, 'announcements.manage');
        $announcement->delete();
        AuditLog::record($request->user(), 'announcement.deleted', $announcement);

        return back()->with('success', 'Announcement deleted.');
    }

    public function featureProduct(Request $request, Product $product)
    {
        $this->authorizePermission($request, 'listings.feature');
        $validated = $request->validate(['featured' => ['required', 'boolean']]);

        $product->forceFill([
            'is_featured' => $validated['featured'],
            'featured_at' => $validated['featured'] ? now() : null,
        ])->save();
        AuditLog::record($request->user(), $validated['featured'] ? 'listing.featured' : 'listing.unfeatured', $product);

        return back()->with('success', $validated['featured'] ? 'Listing featured.' : 'Listing unfeatured.');
    }

    public function auditLogs(Request $request)
    {
        $this->authorizePermission($request, 'audit.view');

        $action = trim((string) $request->input('action', ''));
        $logs = AuditLog::query()->with('actor')
            ->when($action !== '', fn ($q) => $q->where('action', $action))
            ->latest()
            ->paginate(25)
            ->withQueryString()
            ->through(fn (AuditLog $log) => [
                'id' => $log->id,
                'actor_name' => $log->actor?->name,
                'actor_id' => $log->actor_id,
                'action' => $log->action,
                'subject_type' => $log->subject_type,
                'subject_id' => $log->subject_id,
                'reason' => $log->reason,
                'metadata' => $log->metadata,
                'created_at' => $log->created_at?->toIso8601String(),
            ]);

        return Inertia::render('MasterAdmin/audit-logs', [
            'logs' => $logs,
            'action' => $action,
            'actions' => AuditLog::query()->distinct()->orderBy('action')->pluck('action')->all(),
        ]);
    }

    private function validateCategory(Request $request, ?Category $category = null): array
    {
        $validated = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'slug' => ['nullable', 'string', 'max:255', Rule::unique('categories', 'slug')->ignore($category?->id)],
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
            'icon' => ['nullable', 'string', 'max:255'],
            'is_active' => ['nullable', 'boolean'],
            'position' => ['nullable', 'integer', 'min:0'],
        ]);
        $validated['slug'] = $validated['slug'] ?? Str::slug($validated['name']).'-'.Str::lower(Str::random(4));
        $validated['is_active'] = $validated['is_active'] ?? true;
        $validated['position'] = $validated['position'] ?? 0;

        return $validated;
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

    private function authorizePermission(Request $request, string $permission): void
    {
        if (! $request->user()->canDo($permission)) {
            abort(403, 'Forbidden access');
        }
    }
}
