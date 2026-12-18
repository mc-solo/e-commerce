<?php

namespace App\Models;

use App\Support\CatalogCache;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\SoftDeletes;
use Illuminate\Support\Str;
use Laravel\Scout\Searchable;

class Product extends Model
{
    use HasFactory, Searchable, SoftDeletes;

    protected $appends = ['image_url', 'url'];

    protected $fillable = [
        'user_id',
        'condition',
        'location',
        'title',
        'slug',
        'public_id',
        'category_id',
        'category_name',
        'subcategory_id',
        'brand',
        'price',
        'negotiable',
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
        'negotiable' => 'boolean',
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
            'slug' => $this->slug,
            'public_id' => $this->public_id,
            'brand' => $this->brand,
            'description' => $this->description,
            'category_id' => $this->category_id ? (int) $this->category_id : null,
            'category_name' => $this->category_name ?? $this->category?->name,
            'location' => $this->location,
            'condition' => $this->condition,
            'subcategory_id' => $this->subcategory_id ? (int) $this->subcategory_id : null,
            'price' => (float) $this->price,
            'user_id' => (int) $this->user_id,
            'is_active' => (bool) $this->is_active,
            'created_at' => $this->created_at?->timestamp,
        ];
    }

    public function shouldBeSearchable(): bool
    {
        return (bool) $this->is_active && ! $this->trashed();
    }


    /** Canonical public path segment: {title-slug}-{public_id}. */
    public function getRouteKeyName(): string
    {
        return 'slug';
    }

    public function getUrlAttribute(): string
    {
        return '/products/'.($this->slug ?: $this->id);
    }

    /**
     * Resolve /products/{segment} where segment may be the canonical
     * slug, a wrong/old slug ending in the public_id, the bare
     * public_id, or a legacy numeric id. Trashed listings only
     * resolve for the public detail page so it can answer 410 Gone
     * instead of silently pointing at a different post.
     */
    public function resolveRouteBinding($value, $field = null)
    {
        $query = static::query();
        if (request()->route()?->getName() === 'products.show') {
            $query->withTrashed();
        }

        if (is_numeric($value)) {
            return $query->whereKey((int) $value)->first();
        }

        $code = Str::afterLast((string) $value, '-');

        return $query->where('slug', $value)
            ->orWhere('public_id', $value)
            ->orWhere('public_id', $code)
            ->first();
    }

    /** Generate a never-reused public_id and canonical slug. */
    public function ensureSlugAndPublicId(): void
    {
        if (! $this->public_id) {
            do {
                $candidate = Str::lower(Str::random(8));
            } while (static::withTrashed()->where('public_id', $candidate)->exists());
            $this->public_id = $candidate;
        }

        if (! $this->slug) {
            $base = Str::slug((string) $this->title);
            $this->slug = ($base !== '' ? $base : 'listing').'-'.$this->public_id;
        }
    }

    protected static function booted()
    {
        static::creating(fn (Product $product) => $product->ensureSlugAndPublicId());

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
        static::restored(fn () => CatalogCache::bumpProducts());
    }
}
