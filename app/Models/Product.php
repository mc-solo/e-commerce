<?php

namespace App\Models;

use App\Support\CatalogCache;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Laravel\Scout\Searchable;

class Product extends Model
{
    use HasFactory, Searchable;

    protected $appends = ['image_url'];

    protected $fillable = [
        'user_id',
        // 'condition',
        'location',
        'title',
        'category_id',
        'category_name',
        'subcategory_id',
        'brand',
        'price',
        'description',
        'stock_quantity',
        'is_active',
        'rating',
        'rating_count',
    ];

    protected $attributes = [
        'is_active' => true,
    ];

    protected $casts = [
        'is_active' => 'boolean',
        'price' => 'decimal:2',
    ];

    public function user()
    {
        return $this->belongsTo(User::class);
    }

    public function category()
    {
        return $this->belongsTo(Category::class);
    }

    public function images()
    {
        return $this->hasMany(ProductImage::class)->orderBy('position');
    }

    public function subcategory()
    {
        return $this->belongsTo(Subcategory::class);
    }

    public function subcategories()
    {
        return $this->belongsToMany(Subcategory::class);
    }

    public function primaryImage()
    {
        return $this->hasOne(ProductImage::class, 'product_id', 'id')->where('is_primary', true);
    }

    public function getImageUrlAttribute(): ?string
    {
        $image = $this->relationLoaded('images')
            ? $this->images->firstWhere('is_primary', true) ?? $this->images->first()
            : $this->primaryImage()->first();

        return $image?->thumb_url;
    }

    /**
     * Scout index payload. category_id is denormalized onto the product
     * (synced from its subcategory on save) so search filters and SQL
     * indexes can use it directly.
     */
    public function toSearchableArray(): array
    {
        return [
            'id' => $this->id,
            'title' => $this->title,
            'brand' => $this->brand,
            'description' => $this->description,
            'category_id' => $this->category_id ? (int) $this->category_id : null,
            'category_name' => $this->category_name ?? $this->category?->name,
            'subcategory_id' => $this->subcategory_id ? (int) $this->subcategory_id : null,
            'price' => (float) $this->price,
            'user_id' => (int) $this->user_id,
            'is_active' => (bool) $this->is_active,
            'created_at' => $this->created_at?->timestamp,
        ];
    }

    public function shouldBeSearchable(): bool
    {
        return (bool) $this->is_active;
    }

    protected static function booted()
    {
        static::saving(function (Product $product) {
            if ($product->subcategory_id && ($product->isDirty('subcategory_id') || ! $product->category_id)) {
                $product->category_id = Subcategory::whereKey($product->subcategory_id)->value('category_id');
            }

            if ($product->category_id && ($product->isDirty('category_id') || ! $product->category_name)) {
                $product->category_name = Category::whereKey($product->category_id)->value('name');
            }
        });

        static::saved(fn () => CatalogCache::bumpProducts());
        static::deleted(fn () => CatalogCache::bumpProducts());
    }
}
