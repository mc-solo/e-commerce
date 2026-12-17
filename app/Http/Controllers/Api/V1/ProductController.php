<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Resources\ProductResource;
use App\Models\Product;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class ProductController extends Controller
{
    /**
     * Public product list. Mirrors the web home page search.
     * Query: q (search), category_id, subcategory_id, page, per_page (max 50).
     */
    public function index(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'q' => 'nullable|string|max:255',
            'category_id' => 'nullable|integer',
            'subcategory_id' => 'nullable|integer',
            'per_page' => 'nullable|integer|min:1|max:50',
        ]);

        $query = Product::with(['images', 'subcategory.category'])->latest();

        if (! empty($validated['q'])) {
            $term = $validated['q'];
            $query->where(function ($sub) use ($term) {
                $sub->where('title', 'like', "%{$term}%")
                    ->orWhere('description', 'like', "%{$term}%")
                    ->orWhere('brand', 'like', "%{$term}%");
            });
        }

        if (! empty($validated['subcategory_id'])) {
            $query->where('subcategory_id', $validated['subcategory_id']);
        }

        if (! empty($validated['category_id'])) {
            $query->whereHas('subcategory', fn ($sub) => $sub->where('category_id', $validated['category_id']));
        }

        $paginator = $query->paginate($validated['per_page'] ?? 30);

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

    public function show(Product $product): JsonResponse
    {
        $product->load(['images', 'user', 'subcategory.category']);

        return response()->json([
            'data' => new ProductResource($product),
        ]);
    }
}
