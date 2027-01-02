<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Resources\ProductResource;
use App\Models\Product;
use App\Support\CatalogCache;
use App\Support\Moderation;
use App\Support\ProductPosting;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class ProductController extends Controller
{
    /**
     * Public product list. Same shared filters as the web home grid.
     * Query: q, category_id (whole category, all subcategories),
     * subcategory_id, location, min_price, max_price,
     * sort (newest|price_asc|price_desc), page, per_page (max 50).
     */
    public function index(Request $request): JsonResponse
    {
        $validated = $request->validate([
            ...\App\Support\ProductFilters::rules(),
            'page' => 'nullable|integer|min:1',
            'per_page' => 'nullable|integer|min:1|max:50',
        ]);

        $perPage = $validated['per_page'] ?? 30;
        $page = $validated['page'] ?? 1;
        $filters = \App\Support\ProductFilters::fromValidated($validated);

        $paginator = CatalogCache::rememberProducts(
            $filters->cacheKey('api.products', $page, $perPage),
            120,
            fn () => $filters->paginate($perPage, $page,
                ['id', 'user_id', 'title', 'slug', 'public_id', 'brand', 'price', 'location', 'fuel_type', 'subcategory_id', 'category_id', 'category_name', 'description', 'created_at', 'expires_at', 'sold_at', 'is_featured', 'moderation_status', 'views_count'],
                ['images:id,product_id,path,thumb_path,medium_path,is_primary,position', 'category:id,name,slug', 'subcategory:id,category_id,name,slug', 'subcategory.category:id,name,slug'])
        );

        return response()->json([
            'data' => ProductResource::collection($paginator->items()),
            'meta' => [
                'current_page' => $paginator->currentPage(),
                'per_page' => $paginator->perPage(),
                'total' => $paginator->total(),
                'last_page' => $paginator->lastPage(),
                'filters' => $filters->toArray(),
            ],
        ]);
    }

    /** Filter facets: locations, categories with counts, options. */
    public function facets(): JsonResponse
    {
        return response()->json(['data' => \App\Support\ProductFilters::facets()]);
    }

    /**
     * Accepts canonical slug, bare public_id, wrong slug ending in
     * public_id, or legacy numeric id. Deleted/inactive: 410.
     */
    /** Own listings including sold, hidden and removed, for My listings. */
    public function myProducts(Request $request): JsonResponse
    {
        $products = Product::where('user_id', $request->user()->id)
            ->with(['images', 'user', 'category', 'subcategory.category'])
            ->latest()
            ->paginate(min(50, max(1, (int) $request->query('per_page', 30))));

        return response()->json([
            'data' => ProductResource::collection($products->items()),
            'meta' => [
                'current_page' => $products->currentPage(),
                'per_page' => $products->perPage(),
                'total' => $products->total(),
                'last_page' => $products->lastPage(),
            ],
        ]);
    }

    public function show(string $product): JsonResponse
    {
        $model = (new Product)->resolveRouteBinding($product)
            ?? Product::withTrashed()
                ->where(fn ($q) => $q->where('slug', $product)->orWhere('public_id', $product)
                    ->orWhere('public_id', \Illuminate\Support\Str::afterLast($product, '-'))
                    ->when(is_numeric($product), fn ($q) => $q->orWhere('id', (int) $product)))
                ->first();

        if (! $model) {
            return response()->json(['message' => 'Listing not found.'], 404);
        }

        $viewer = auth('sanctum')->user();
        if (! $model->visibleTo($viewer)) {
            return response()->json(['message' => 'Listing not found.'], 404);
        }

        if ($model->trashed() || ! $model->is_active || $model->is_expired) {
            return response()->json([
                'message' => 'This listing is no longer available.',
                'slug' => $model->slug,
                'public_id' => $model->public_id,
            ], 410);
        }

        // Same public payload for guests and owners, cached 300s and
        // invalidated by the version bump on save/delete/restore.
        $data = CatalogCache::rememberProducts('api.detail.'.$model->id, 300, function () use ($model) {
            $model->load(['images', 'user', 'category', 'subcategory.category']);

            return (new ProductResource($model))->resolve();
        });

        // One detail fetch is one open, so it counts one view,
        // guests and owner included (issue #82). The increment
        // happens after the 410 check above, and the fresh count
        // overrides the cached payload so the response that
        // renders always shows the new total. List, search,
        // suggestions, facets and watchlist fetches never count.
        $data['views_count'] = $model->recordView();
        $data['days_remaining'] = $model->days_remaining;
        $data['is_watchlisted'] = $viewer ? $viewer->watchlistProducts()->whereKey($model->id)->exists() : false;
        // Moderation fields are per viewer, never served from the
        // shared cache payload.
        unset($data['moderation_status'], $data['moderation_reason'], $data['moderated_at']);
        if ($viewer && ($viewer->id === $model->user_id || $viewer->isStaff())) {
            $data['moderation_status'] = $model->moderation_status ?? 'visible';
            $data['moderation_reason'] = $model->moderation_reason;
            $data['moderated_at'] = $model->moderated_at?->toIso8601String();
        }

        return response()->json(['data' => $data]);
    }

    /**
     * Create a listing (auth, multipart). Max 6 images, each max
     * 4 MB. Clients should compress first: long edge 1600px,
     * WebP quality 0.82. Server makes 400/800/1600 WebP variants
     * on the queue. Posting needs a name plus a verified phone (shared through Telegram).
     */
    public function store(Request $request): JsonResponse
    {
        if (! ProductPosting::canPost($request->user())) {
            return response()->json([
                'message' => 'Add your name and share your phone number with Telegram before posting an item, so buyers can reach you.',
                'code' => 'profile_incomplete',
            ], 422);
        }

        $validated = $request->validate(ProductPosting::storeRules(), ProductPosting::messages());
        $product = ProductPosting::create($request->user(), $validated);
        $product->load(['images', 'user', 'category', 'subcategory.category']);

        return response()->json(['data' => new ProductResource($product)], 201);
    }

    /**
     * Update own listing (auth, multipart POST or PUT). Send
     * removed_images[] to delete, image_order[] tokens
     * existing:{id} and new:{index} to set exact photo order,
     * first token is the cover photo. Total stays max 6.
     */
    public function update(Request $request, Product $product): JsonResponse
    {
        if ($product->user_id !== $request->user()->id) {
            return response()->json(['message' => 'Unauthorized action.'], 403);
        }

        $validated = $request->validate(ProductPosting::updateRules(), ProductPosting::messages());
        ProductPosting::update($product, $validated, $request);
        $product->load(['images', 'user', 'category', 'subcategory.category']);

        return response()->json(['data' => new ProductResource($product)]);
    }

    /** Mark own listing sold. Sold listings leave browse; detail stays public. */
    public function markSold(Request $request, Product $product): JsonResponse
    {
        if ($product->user_id !== $request->user()->id || ! $request->user()->canDo('listings.mark-sold-own')) {
            return response()->json(['message' => 'Unauthorized action.'], 403);
        }

        if ($product->sold_at === null) {
            $product->forceFill(['sold_at' => now()])->save();
        }
        $product->load(['images', 'user', 'category', 'subcategory.category']);

        return response()->json(['data' => new ProductResource($product->refresh())]);
    }

    /**
     * Delete a listing (soft delete, issue #92). The owner needs
     * listings.delete-own; an admin may delete any listing, which
     * is audit-logged. Moderators and non-owners get 403 and can
     * use the moderation remove endpoint instead, which is
     * reversible. The app gates its delete button on the auth
     * role (state.isAdmin) and calls this endpoint.
     */
    public function destroy(Request $request, Product $product): JsonResponse
    {
        $user = $request->user();
        $isOwnerWithPermission = $product->user_id === $user->id && $user->canDo('listings.delete-own');
        if (! $isOwnerWithPermission && ! $user->isAdmin()) {
            return response()->json(['message' => 'Unauthorized action.'], 403);
        }

        Moderation::deleteListing($user, $product);

        return response()->json(['message' => 'Listing deleted.']);
    }
}
