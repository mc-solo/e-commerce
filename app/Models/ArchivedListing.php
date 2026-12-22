<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

/**
 * Text-only metadata kept for admin after a listing hits its
 * 30-day limit and is removed with its images. No image files
 * or image URLs are kept here.
 */
class ArchivedListing extends Model
{
    protected $fillable = [
        'product_id', 'public_id', 'slug', 'user_id',
        'poster_name', 'poster_phone', 'poster_email', 'poster_telegram_username',
        'title', 'category_name', 'subcategory_name', 'brand', 'price',
        'negotiable', 'condition', 'location', 'description',
        'posted_at', 'expired_at', 'removed_at',
    ];

    protected $casts = [
        'negotiable' => 'boolean',
        'price' => 'decimal:2',
        'posted_at' => 'datetime',
        'expired_at' => 'datetime',
        'removed_at' => 'datetime',
    ];

    public static function fromProduct(Product $product): self
    {
        $product->loadMissing(['user', 'subcategory.category']);
        $user = $product->user;

        return self::create([
            'product_id' => $product->id,
            'public_id' => $product->public_id,
            'slug' => $product->slug,
            'user_id' => $product->user_id,
            'poster_name' => $user?->name,
            'poster_phone' => $user?->phone_number,
            'poster_email' => $user?->email,
            'poster_telegram_username' => $user?->telegram_username ?? null,
            'title' => $product->title,
            'category_name' => $product->category_name ?? $product->subcategory?->category?->name,
            'subcategory_name' => $product->subcategory?->name,
            'brand' => $product->brand,
            'price' => $product->price,
            'negotiable' => (bool) $product->negotiable,
            'condition' => $product->condition,
            'location' => $product->location,
            'description' => $product->description,
            'posted_at' => $product->created_at,
            'expired_at' => $product->expires_at,
            'removed_at' => now(),
        ]);
    }
}
