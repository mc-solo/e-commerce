<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Models\Category;
use App\Models\Product;
use App\Support\ProductFilters;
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
            'q' => 'required|string|min:2|max:'.ProductFilters::SEARCH_MAX_LENGTH,
        ], ProductFilters::messages());

        $term = trim($validated['q']);
        $cacheKey = 'search.suggestions.'.md5(mb_strtolower($term));

        $payload = Cache::remember($cacheKey, 60, function () use ($term) {
            $search = Product::search($term)->where('is_active', true)->where('moderation_status', 'visible')->where('expires_at', '>', now()->timestamp);

            // Meilisearch: only retrieve fields the dropdown renders.
            if (config('scout.driver') === 'meilisearch') {
                $search->options(['attributesToRetrieve' => ['id', 'title', 'slug', 'public_id', 'brand', 'price', 'category_name']]);
            }

            try {
                $products = $search
                    ->query(fn ($query) => $query
                        ->select(['id', 'title', 'slug', 'public_id', 'brand', 'price', 'category_name', 'expires_at', 'moderation_status', 'sold_at'])
                        ->publiclyVisible()
                        ->notExpired()
                        ->with(['images:id,product_id,path,thumb_path,is_primary,position']))
                    ->take(5)
                    ->get();
            } catch (\Throwable $e) {
                // Meilisearch configured but not running: database
                // fallback so suggestions keep working, never a 500.
                \Illuminate\Support\Facades\Log::warning('Suggestions search engine unavailable, database fallback', [
                    'error' => $e->getMessage(),
                ]);
                $like = '%'.$term.'%';
                $products = Product::query()
                    ->where('is_active', true)
                    ->publiclyVisible()
                    ->notExpired()
                    ->where(fn ($q) => $q->where('title', 'like', $like)
                        ->orWhere('brand', 'like', $like)
                        ->orWhere('category_name', 'like', $like))
                    ->select(['id', 'title', 'slug', 'public_id', 'brand', 'price', 'category_name', 'expires_at'])
                    ->with(['images:id,product_id,path,thumb_path,is_primary,position'])
                    ->latest()
                    ->take(5)
                    ->get();
            }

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
                ->select(['id', 'name', 'slug'])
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
                    'thumb_url' => ($product->images->firstWhere('is_primary', true) ?? $product->images->first())?->thumb_url,
                    'category' => $product->category_name,
                    'slug' => $product->slug,
                    'public_id' => $product->public_id,
                    'url' => $product->url,
                ])->values()->all(),
                'categories' => $categories->all(),
            ];
        });

        return response()->json($payload);
    }
}
