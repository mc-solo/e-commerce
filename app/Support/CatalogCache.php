<?php

namespace App\Support;

use Closure;
use Illuminate\Support\Facades\Cache;

/**
 * Versioned catalog caching.
 *
 * Cache tags need Redis/Memcached, which local and test setups may not
 * have. Instead every product/category cache key carries a version
 * number; bumping the version invalidates all older entries at once on
 * any cache store (array, file, database, Redis).
 */
class CatalogCache
{
    public const PRODUCTS_VERSION_KEY = 'catalog.products.version';

    public const CATEGORIES_VERSION_KEY = 'catalog.categories.version';

    public static function productsVersion(): int
    {
        return (int) Cache::rememberForever(self::PRODUCTS_VERSION_KEY, fn () => 1);
    }

    public static function categoriesVersion(): int
    {
        return (int) Cache::rememberForever(self::CATEGORIES_VERSION_KEY, fn () => 1);
    }

    public static function bumpProducts(): void
    {
        Cache::forever(self::PRODUCTS_VERSION_KEY, self::productsVersion() + 1);
    }

    public static function bumpCategories(): void
    {
        Cache::forever(self::CATEGORIES_VERSION_KEY, self::categoriesVersion() + 1);
        // Category names appear inside product payloads too.
        self::bumpProducts();
    }

    public static function rememberProducts(string $key, int $ttlSeconds, Closure $callback): mixed
    {
        return Cache::remember(
            'products.v'.self::productsVersion().'.'.$key,
            $ttlSeconds,
            $callback
        );
    }

    public static function rememberCategories(string $key, int $ttlSeconds, Closure $callback): mixed
    {
        return Cache::remember(
            'categories.v'.self::categoriesVersion().'.'.$key,
            $ttlSeconds,
            $callback
        );
    }
}
