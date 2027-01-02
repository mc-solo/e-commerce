<?php
namespace App\Http\Controllers\Api\V1;
use App\Http\Controllers\Controller;
use App\Http\Resources\ProductResource;
use App\Models\Product;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
class WatchlistController extends Controller {
    public function index(Request $request): JsonResponse {
        $products = $request->user()->watchlistProducts()
            ->where('is_active', true)->where('moderation_status', 'visible')->notExpired()
            ->with(['images', 'user', 'category', 'subcategory.category'])
            ->orderByPivot('created_at', 'desc')->paginate(30);
        foreach ($products as $p) { $p->setAttribute('is_watchlisted', true); }
        return response()->json([
            'data' => ProductResource::collection($products->items()),
            'meta' => ['current_page' => $products->currentPage(), 'per_page' => $products->perPage(), 'total' => $products->total(), 'last_page' => $products->lastPage()],
        ]);
    }
    public function toggle(Request $request, Product $product): JsonResponse {
        $user = $request->user();
        if ($user->watchlistProducts()->whereKey($product->id)->exists()) {
            $user->watchlistProducts()->detach($product->id);
            return response()->json(['data' => ['product_id' => $product->id, 'is_watchlisted' => false]]);
        }
        $user->watchlistProducts()->syncWithoutDetaching([$product->id]);
        return response()->json(['data' => ['product_id' => $product->id, 'is_watchlisted' => true]], 201);
    }
}
