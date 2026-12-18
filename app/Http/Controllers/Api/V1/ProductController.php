<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Resources\ProductResource;
use App\Models\Product;
use App\Support\CatalogCache;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class ProductController extends Controller
{
    /**
     * Public product list. Mirrors the web home page search.
     * Query: q (search via Scout/Meilisearch), category_id,
     * subcategory_id, page, per_page (max 50).
     */
    public function index(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'q' => 'nullable|string|max:255',
            'category_id' => 'nullable|integer',
            'subcategory_id' => 'nullable|integer',
            'page' => 'nullable|integer|min:1',
            'per_page' => 'nullable|integer|min:1|max:50',
        ]);

        $perPage = $validated['per_page'] ?? 30;
        $page = $validated['page'] ?? 1;
        $term = trim($validated['q'] ?? '');

        $cacheKey = 'api.products.'.md5(json_encode([
            $term,
            $validated['category_id'] ?? null,
            $validated['subcategory_id'] ?? null,
            $page,
            $perPage,
        ]));

        $paginator = CatalogCache::rememberProducts($cacheKey, 120, function () use ($validated, $term, $perPage, $page) {
            if ($term !== '') {
                $search = Product::search($term)
                    ->where('is_active', true)
                    ->query(fn ($query) => $query->select(['id', 'title', 'slug', 'public_id', 'brand', 'price', 'location', 'subcategory_id', 'category_id', 'category_name', 'description', 'created_at'])->with(['images:id,product_id,path,thumb_path,medium_path,is_primary,position', 'subcategory:id,category_id,name,slug', 'subcategory.category:id,name,slug']));

                if (! empty($validated['subcategory_id'])) {
                    $search->where('subcategory_id', (int) $validated['subcategory_id']);
                }

                if (! empty($validated['category_id'])) {
                    $search->where('category_id', (int) $validated['category_id']);
                }

                return $search->paginate($perPage, 'page', $page);
            }

            $query = Product::with(['images:id,product_id,path,thumb_path,medium_path,is_primary,position', 'subcategory:id,category_id,name,slug', 'subcategory.category:id,name,slug'])
                ->select(['id', 'title', 'slug', 'public_id', 'brand', 'price', 'location', 'subcategory_id', 'category_id', 'category_name', 'description', 'created_at'])
                ->where('is_active', true)
                ->latest();

            if (! empty($validated['subcategory_id'])) {
                $query->where('subcategory_id', $validated['subcategory_id']);
            }

            if (! empty($validated['category_id'])) {
                $query->where('category_id', $validated['category_id']);
            }

            return $query->paginate($perPage, ['*'], 'page', $page);
        });

        return response()->json([
            'data' => ProductResource::collection($paginator->items()),
            'meta' => [
                'current_page' => $paginator->currentPage(),
                'per_page' => $paginator->perPage(),
                'total' => $paginator->total(),
                'last_page' => $paginator->lastPage(),
            ],
        ]);
    }

    /**
     * Accepts canonical slug, bare public_id, wrong slug ending in
     * public_id, or legacy numeric id. Deleted/inactive: 410.
     */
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

        if ($model->trashed() || ! $model->is_active) {
            return response()->json([
                'message' => 'This listing is no longer available.',
                'slug' => $model->slug,
                'public_id' => $model->public_id,
            ], 410);
        }

        $model->load(['images', 'user', 'subcategory.category']);

        return response()->json([
            'data' => new ProductResource($model),
        ]);
    }
}
