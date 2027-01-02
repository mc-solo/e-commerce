<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class ProductResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        // Moderation fields are owner and staff only. The viewer
        // may come from the web session or a Sanctum token.
        $viewer = $request->user() ?? auth('sanctum')->user();
        $canSeeModeration = $viewer !== null
            && ($viewer->id === $this->user_id || $viewer->isStaff());

        // Issue #97: category comes from the product itself,
        // not through its subcategory. The six categories
        // without subcategories show subcategory null even if
        // a stale row still points at one.
        $category = $this->relationLoaded('category')
            ? $this->category
            : ($this->relationLoaded('subcategory') ? $this->subcategory?->category : null);
        $subcategory = $this->relationLoaded('subcategory') ? $this->subcategory : null;
        if ($category?->forbidsSubcategory()) {
            $subcategory = null;
        }
        $hasCategory = $this->relationLoaded('category') || $this->relationLoaded('subcategory');

        return [
            'id' => $this->id,
            'slug' => $this->slug,
            'public_id' => $this->public_id,
            'url' => $this->url,
            'title' => $this->title,
            'description' => $this->description,
            'brand' => $this->brand,
            'price' => (float) $this->price,
            'currency' => 'ETB',
            'location' => $this->location,
            'fuel_type' => $this->fuel_type,
            'category_id' => $this->category_id,
            'is_watchlisted' => (bool) ($this->is_watchlisted ?? false),
            'subcategory_id' => $subcategory?->id,
            'category' => $this->when($hasCategory, fn () => $category ? [
                'id' => $category->id,
                'name' => $category->name,
                'slug' => $category->slug,
            ] : null),
            'subcategory' => $this->when($hasCategory, fn () => $subcategory ? [
                'id' => $subcategory->id,
                'name' => $subcategory->name,
                'slug' => $subcategory->slug,
            ] : null),
            'images' => $this->whenLoaded('images', fn () => $this->images->map(fn ($image) => [
                'url' => $image->url,
                'thumb_url' => $image->thumb_url,
                'medium_url' => $image->medium_url,
                'is_primary' => (bool) $image->is_primary,
                'position' => $image->position,
            ])->values()),
            'seller' => $this->whenLoaded('user', fn () => [
                'id' => $this->user->id,
                'name' => $this->user->name,
                'avatar_url' => $this->user->avatar_url,
                'phone_number' => $this->user->phone_number,
                'member_since' => $this->user->created_at?->format('Y'),
            ]),
            'created_at' => $this->created_at?->toIso8601String(),
            'posted_at' => $this->created_at?->toIso8601String(),
            'expires_at' => $this->expires_at?->toIso8601String(),
            'is_sold' => $this->sold_at !== null,
            'sold_at' => $this->sold_at?->toIso8601String(),
            'is_featured' => (bool) $this->is_featured,
            'moderation_status' => $this->when($canSeeModeration, fn () => $this->moderation_status ?? 'visible'),
            'moderation_reason' => $this->when($canSeeModeration, fn () => $this->moderation_reason),
            'moderated_at' => $this->when($canSeeModeration, fn () => $this->moderated_at?->toIso8601String()),
            'views_count' => (int) ($this->views_count ?? 0),
            'is_expired' => (bool) $this->is_expired,
            'days_remaining' => $this->days_remaining,
            'primary_image' => $this->whenLoaded('images', fn () => ($img = $this->images->firstWhere('is_primary', true) ?? $this->images->first()) ? [
                'url' => $img->url,
                'thumb_url' => $img->thumb_url,
                'medium_url' => $img->medium_url,
                'is_primary' => true,
                'position' => $img->position,
            ] : null),
        ];
    }
}
