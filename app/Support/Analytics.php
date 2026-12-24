<?php

namespace App\Support;

use App\Models\ArchivedListing;
use App\Models\Product;
use App\Models\Report;
use App\Models\User;
use App\Models\WatchlistItem;
use Illuminate\Support\Facades\DB;

/**
 * Real platform metrics from live queries only. There is no
 * payment system, so there are no revenue or order numbers here;
 * every value is a count of rows that exist.
 */
class Analytics
{
    /** @return array<string, mixed> */
    public static function platform(): array
    {
        $usersByRole = [
            'admin' => User::whereHas('roles', fn ($q) => $q->whereIn('name', ['admin', 'master_admin']))->count(),
            'moderator' => User::whereHas('roles', fn ($q) => $q->where('name', 'moderator'))
                ->whereDoesntHave('roles', fn ($q) => $q->whereIn('name', ['admin', 'master_admin']))->count(),
        ];
        $totalUsers = User::count();
        $usersByRole['user'] = max(0, $totalUsers - $usersByRole['admin'] - $usersByRole['moderator']);

        $listingsTotal = Product::withTrashed()->count();
        $listingsActive = Product::where('is_active', true)
            ->where('moderation_status', 'visible')
            ->whereNull('sold_at')->notExpired()->count();

        return [
            'users' => [
                'total' => $totalUsers,
                'by_role' => $usersByRole,
                'suspended' => User::whereNotNull('suspended_at')->count(),
                'deleted' => User::onlyTrashed()->count(),
                'new_7d' => User::where('created_at', '>=', now()->subDays(7))->count(),
                'new_30d' => User::where('created_at', '>=', now()->subDays(30))->count(),
            ],
            'listings' => [
                'total' => $listingsTotal,
                'active' => $listingsActive,
                'sold' => Product::whereNotNull('sold_at')->count(),
                'hidden' => Product::where('moderation_status', 'hidden')->count(),
                'removed' => Product::where('moderation_status', 'removed')->count(),
                'expired' => Product::expired()->count(),
                'featured' => Product::where('is_featured', true)->count(),
                'deleted' => Product::onlyTrashed()->count(),
                'new_7d' => Product::withTrashed()->where('created_at', '>=', now()->subDays(7))->count(),
                'new_30d' => Product::withTrashed()->where('created_at', '>=', now()->subDays(30))->count(),
            ],
            'reports' => [
                'total' => Report::count(),
                'open' => Report::where('status', 'open')->count(),
                'reviewing' => Report::where('status', 'reviewing')->count(),
                'resolved' => Report::where('status', 'resolved')->count(),
                'dismissed' => Report::where('status', 'dismissed')->count(),
            ],
            'watchlist_saves' => WatchlistItem::count(),
            'archived_listings' => ArchivedListing::count(),
            'top_categories' => Product::query()
                ->whereNotNull('category_name')
                ->select('category_name', DB::raw('count(*) as listings_count'))
                ->groupBy('category_name')
                ->orderByDesc('listings_count')
                ->limit(10)
                ->get()
                ->map(fn ($row) => [
                    'category' => $row->category_name,
                    'listings_count' => (int) $row->listings_count,
                ])->all(),
        ];
    }

    /** Queue summary for the moderator dashboard. */
    public static function moderationQueue(): array
    {
        return [
            'reports_open' => Report::where('status', 'open')->count(),
            'reports_reviewing' => Report::where('status', 'reviewing')->count(),
            'reports_resolved' => Report::where('status', 'resolved')->count(),
            'listings_hidden' => Product::where('moderation_status', 'hidden')->count(),
            'listings_removed' => Product::where('moderation_status', 'removed')->count(),
            'users_suspended' => User::whereNotNull('suspended_at')->count(),
            'archived_listings' => ArchivedListing::count(),
        ];
    }

    /** Own-listing metrics for sales insights. Real counts only. */
    public static function ownListings(User $user): array
    {
        $ownIds = Product::where('user_id', $user->id)->pluck('id');

        return [
            'active' => Product::where('user_id', $user->id)
                ->where('is_active', true)->where('moderation_status', 'visible')
                ->whereNull('sold_at')->notExpired()->count(),
            'sold' => Product::where('user_id', $user->id)->whereNotNull('sold_at')->count(),
            'hidden' => Product::where('user_id', $user->id)->where('moderation_status', 'hidden')->count(),
            'removed' => Product::where('user_id', $user->id)->where('moderation_status', 'removed')->count(),
            'watchlist_saves_received' => WatchlistItem::whereIn('product_id', $ownIds)->count(),
            'reports_on_own_listings' => Report::whereIn('product_id', $ownIds)->count(),
            'total_posted_so_far' => (int) ($user->total_items_posted_so_far ?? 0),
        ];
    }
}
