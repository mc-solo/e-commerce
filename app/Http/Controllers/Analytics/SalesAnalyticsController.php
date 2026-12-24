<?php

namespace App\Http\Controllers\Analytics;

use App\Http\Controllers\Controller;
use App\Models\Product;
use App\Support\Analytics;
use Illuminate\Http\Request;
use Inertia\Inertia;

class SalesAnalyticsController extends Controller
{
    /**
     * Own listings with real metrics only: active and sold
     * counts, watchlist saves received, reports on own listings.
     * There is no payment system, so no revenue numbers.
     */
    public function index(Request $request)
    {
        $user = $request->user();

        $products = Product::with('images')
            ->withCount('watchlistUsers')
            ->where('user_id', $user->id)
            ->notExpired()
            ->latest()
            ->paginate(10)
            ->through(fn (Product $product) => [
                'id' => $product->id,
                'slug' => $product->slug,
                'url' => $product->url,
                'title' => $product->title,
                'price' => (float) $product->price,
                'created_at' => $product->created_at?->toIso8601String(),
                'expires_at' => $product->expires_at?->toIso8601String(),
                'days_remaining' => $product->days_remaining,
                'is_sold' => $product->sold_at !== null,
                'sold_at' => $product->sold_at?->toIso8601String(),
                'is_featured' => (bool) $product->is_featured,
                'moderation_status' => $product->moderation_status ?? 'visible',
                'moderation_reason' => $product->moderation_reason,
                'watchlist_saves' => $product->watchlist_users_count,
                'image_url' => $product->image_url,
            ]);

        return Inertia::render('user/sales-insights', [
            'item_data' => [
                'items' => $products,
                'total_items_posted_so_far' => (int) ($user->total_items_posted_so_far ?? 0),
            ],
            'metrics' => Analytics::ownListings($user),
        ]);
    }
}
