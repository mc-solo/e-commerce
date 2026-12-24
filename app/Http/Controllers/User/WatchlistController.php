<?php
namespace App\Http\Controllers\User;
use App\Http\Controllers\Controller;
use App\Models\Product;
use Illuminate\Http\Request;
use Inertia\Inertia;
class WatchlistController extends Controller {
    public function index(Request $request) {
        $products = $request->user()->watchlistProducts()
            ->where('is_active', true)->where('moderation_status', 'visible')->notExpired()
            ->with('images:id,product_id,path,thumb_path,is_primary,position')
            ->orderByPivot('created_at', 'desc')->get()
            ->map(fn ($p) => [
                'id' => $p->id, 'title' => $p->title, 'slug' => $p->slug, 'url' => $p->url,
                'price' => (float) $p->price, 'location' => $p->location, 'condition' => $p->condition,
                'tenure' => $p->tenure, 'fuel_type' => $p->fuel_type,
                'posted_at' => $p->created_at?->toIso8601String(),
                'image_url' => $p->image_url,
            ])->values();
        return Inertia::render('user/watchlist', ['products' => $products]);
    }
    public function toggle(Request $request, Product $product) {
        $user = $request->user();
        if ($user->watchlistProducts()->whereKey($product->id)->exists()) {
            $user->watchlistProducts()->detach($product->id);
            $saved = false;
        } else {
            $user->watchlistProducts()->syncWithoutDetaching([$product->id]);
            $saved = true;
        }
        if ($request->expectsJson() || $request->header('X-Inertia')) {
            return back()->with('success', $saved ? 'Saved to watchlist.' : 'Removed from watchlist.');
        }
        return back();
    }
}
