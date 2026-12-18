<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Models\Category;
use App\Models\Product;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;

class SearchController extends Controller
{
    /**
     * Search suggestions for the autocomplete dropdown.
     * Amazon/Algolia pattern: query suggestions, product previews
     * with image and price, and category scopes, in one response.
     * Works on Meilisearch (production, typo tolerant) and the
     * Scout database driver (local, no extra server).
     */
    public function suggestions(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'q' => 'required|string|min:2|max:255',
        ]);

        $term = trim($validated['q']);
        $cacheKey = 'search.suggestions.'.md5(mb_strtolower($term));

        $payload = Cache::remember($cacheKey, 60, function () use ($term) {
            $products = Product::search($term)
                ->where('is_active', true)
                ->query(fn ($query) => $query->with(['images', 'category']))
                ->take(5)
                ->get();

            $suggestions = $products
                ->flatMap(fn (Product $product) => array_filter([$product->title, $product->brand]))
                ->map(fn (string $value) => trim($value))
                ->filter(fn (string $value) => mb_stripos($value, $term) !== false || mb_stripos($term, $value) !== false)
                ->unique(fn (string $value) => mb_strtolower($value))
                ->take(5)
                ->values();

            // Typo-tolerant engines can match titles that do not contain
            // the typed text; fall back to the top titles so the
            // suggestions section is never empty when products matched.
            if ($suggestions->isEmpty() && $products->isNotEmpty()) {
                $suggestions = $products->pluck('title')->unique()->take(5)->values();
            }

            $categories = Category::query()
                ->where('is_active', true)
                ->where('name', 'like', '%'.$term.'%')
                ->withCount(['subcategories'])
                ->orderBy('position')
                ->take(3)
                ->get()
                ->map(fn (Category $category) => [
                    'id' => $category->id,
                    'name' => $category->name,
                    'slug' => $category->slug,
                ])
                ->values();

            return [
                'suggestions' => $suggestions->all(),
                'products' => $products->map(fn (Product $product) => [
                    'id' => $product->id,
                    'title' => $product->title,
                    'brand' => $product->brand,
                    'price' => (float) $product->price,
                    'thumb_url' => $product->images->first()?->thumb_url,
                    'category' => $product->category?->name,
                ])->values()->all(),
                'categories' => $categories->all(),
            ];
        });

        return response()->json($payload);
    }
}
