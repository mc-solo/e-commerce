<?php

namespace App\Models;

use App\Support\CatalogCache;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\SoftDeletes;

class Category extends Model
{
    use SoftDeletes;

    /**
     * Issue #97: only these three seeded categories keep
     * subcategories. Posting there requires choosing one.
     * Matched by name or slug (slugs are stored with a leading
     * slash, for example "/electronics").
     */
    public const SUBCATEGORY_NAMES = ['Electronics', 'Automotives', 'Houses'];

    public const SUBCATEGORY_SLUGS = ['electronics', 'automotives', 'houses'];

    /**
     * Issue #97: these six seeded categories have no
     * subcategories anywhere. Posting there is category only,
     * a sent subcategory_id is rejected, and admin cannot add
     * subcategories under them.
     */
    public const NO_SUBCATEGORY_NAMES = [
        'Fashion & Beauty', 'Furniture & Appliances', 'Services',
        'Jobs', 'Books', 'Others',
    ];

    public const NO_SUBCATEGORY_SLUGS = [
        'fashions', 'furniture', 'services', 'jobs', 'books', 'others',
    ];

    /** True for Electronics, Automotives and Houses. */
    public function requiresSubcategory(): bool
    {
        return in_array($this->name, self::SUBCATEGORY_NAMES, true)
            || in_array(trim((string) $this->slug, '/'), self::SUBCATEGORY_SLUGS, true);
    }

    /** True for the six categories that have no subcategories. */
    public function forbidsSubcategory(): bool
    {
        return in_array($this->name, self::NO_SUBCATEGORY_NAMES, true)
            || in_array(trim((string) $this->slug, '/'), self::NO_SUBCATEGORY_SLUGS, true);
    }

    /**
     * Whether clients should offer a subcategory picker for
     * this category. False only for the six; a category an
     * admin creates later may still get subcategories.
     */
    public function hasSubcategories(): bool
    {
        return ! $this->forbidsSubcategory();
    }

    protected $fillable = [
        'name', 'slug', 'description', 'image', 'icon',
        'meta_title', 'meta_description', 'is_featured', 
        'is_active', 'position'
    ];

    public function subcategories(): HasMany
    {
        return $this->hasMany(Subcategory::class)->orderBy('position');
    }

    public function activeSubcategories(): HasMany
    {
        return $this->subcategories()->where('is_active', true);
    }

    public function products(): HasMany
    {
        return $this->hasMany(Product::class, 'category_id');
    }

    protected static function booted()
    {
        static::saved(fn () => CatalogCache::bumpCategories());
        static::deleted(fn () => CatalogCache::bumpCategories());
    }
}
