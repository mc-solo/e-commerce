<?php

namespace App\Models;

use App\Support\CatalogCache;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\SoftDeletes;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Laravel\Scout\Searchable;

class Product extends Model
{
    use HasFactory, Searchable, SoftDeletes;

    /** Maximum days a listing stays posted (storage cost control). */
    public const LISTING_DAYS = 30;


    protected $appends = ['image_url', 'url', 'is_expired', 'days_remaining'];

    protected $fillable = [
        'user_id',
        'condition',
        'tenure',
        'fuel_type',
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
        'expires_at',
        'images_purged_at',
        'moderation_status',
        'moderation_reason',
        'moderated_by',
        'moderated_at',
        'sold_at',
        'is_featured',
        'featured_at',
    ];

    protected $attributes = [
        'views_count' => 0,
        'is_active' => true,
        'moderation_status' => 'visible',
        'is_featured' => false,
    ];

    protected $casts = [
        'is_active' => 'boolean',
        'negotiable' => 'boolean',
        'price' => 'decimal:2',
        'expires_at' => 'datetime',
        'images_purged_at' => 'datetime',
        'moderated_at' => 'datetime',
        'sold_at' => 'datetime',
        'is_featured' => 'boolean',
        'featured_at' => 'datetime',
        'views_count' => 'integer',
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

    public function watchlistUsers()
    {
        return $this->belongsToMany(User::class, 'watchlist_items')->withTimestamps();
    }

    public function subcategory()
    {
        return $this->belongsTo(Subcategory::class);
    }

    public function subcategories()
    {
        return $this->belongsToMany(Subcategory::class);
    }

    public function scopeNotExpired($query)
    {
        return $query->where(fn ($q) => $q->whereNull('expires_at')->orWhere('expires_at', '>', now()));
    }

    /** Publicly browsable: visible to everyone, not sold. */
    public function scopePubliclyVisible($query)
    {
        return $query->where('moderation_status', 'visible')->whereNull('sold_at');
    }

    public function getIsSoldAttribute(): bool
    {
        return $this->sold_at !== null;
    }

    public function isModerated(): bool
    {
        return $this->moderation_status !== 'visible';
    }

    /** Owner and staff may see hidden or removed listings. */
    public function visibleTo(?User $viewer): bool
    {
        if (! $this->isModerated()) {
            return true;
        }

        return $viewer !== null && ($viewer->id === $this->user_id || $viewer->isStaff());
    }

    /**
     * Count one detail page open and return the fresh seen count.
     * Atomic increment at the query level: no model events (so the
     * catalog cache is not bumped on every view), no updated_at
     * change, and concurrent opens never lose a count.
     */
    public function recordView(): int
    {
        DB::table('products')->where('id', $this->id)->increment('views_count');

        return $this->views_count = (int) DB::table('products')
            ->where('id', $this->id)
            ->value('views_count');
    }

    public function reports()
    {
        return $this->hasMany(Report::class);
    }

    public function scopeExpired($query)
    {
        return $query->whereNotNull('expires_at')->where('expires_at', '<=', now());
    }

    public function getIsExpiredAttribute(): bool
    {
        return $this->expires_at !== null && $this->expires_at->lte(now());
    }

    public function getDaysRemainingAttribute(): ?int
    {
        if (! $this->expires_at) {
            return null;
        }

        return max(0, (int) ceil(now()->diffInSeconds($this->expires_at, false) / 86400));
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
            'tenure' => $this->tenure,
            'fuel_type' => $this->fuel_type,
            'subcategory_id' => $this->subcategory_id ? (int) $this->subcategory_id : null,
            'price' => (float) $this->price,
            'user_id' => (int) $this->user_id,
            'is_active' => (bool) $this->is_active,
            'moderation_status' => $this->moderation_status ?? 'visible',
            'is_featured' => (bool) $this->is_featured,
            'sold_at' => $this->sold_at?->timestamp,
            'created_at' => $this->created_at?->timestamp,
            'expires_at' => $this->expires_at?->timestamp,
        ];
    }

    public function shouldBeSearchable(): bool
    {
        return (bool) $this->is_active && ! $this->trashed() && ! $this->is_expired
            && ($this->moderation_status ?? 'visible') === 'visible' && $this->sold_at === null;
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
        static::creating(function (Product $product) {
            $product->ensureSlugAndPublicId();
            if (! $product->expires_at) {
                $base = $product->created_at ? \Illuminate\Support\Carbon::parse($product->created_at) : now();
                $product->expires_at = $base->copy()->addDays(self::LISTING_DAYS);
            }
        });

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
