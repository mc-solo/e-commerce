<?php

use App\Models\Category;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * Issue #97: remove subcategories everywhere for Fashion &
 * Beauty, Furniture & Appliances, Services, Jobs, Books and
 * Others. Only Electronics, Automotives and Houses keep
 * subcategories.
 *
 * Destructive: products in the six categories get
 * subcategory_id set to null (their category_id is kept, and
 * filled from the subcategory first when it was missing),
 * then the six categories' subcategories are deleted.
 * Live listings are test data and there are no real users
 * yet, so this clean break is intended.
 *
 * Timestamp note: this runs after 2027_01_02_000001 from the
 * frontend validation work (PR #96) when both are merged.
 */
return new class extends Migration
{
    public function up(): void
    {
        // products.subcategory_id was NOT NULL with a cascading
        // foreign key. Category-only listings need it nullable,
        // and deleting a subcategory must never delete listings.
        if (DB::connection()->getDriverName() === 'mysql') {
            Schema::table('products', function (Blueprint $table) {
                $table->dropForeign(['subcategory_id']);
            });
            Schema::table('products', function (Blueprint $table) {
                $table->foreignId('subcategory_id')->nullable()->change();
                $table->foreign('subcategory_id')->references('id')->on('subcategories')->nullOnDelete();
            });
        } else {
            Schema::table('products', function (Blueprint $table) {
                $table->foreignId('subcategory_id')->nullable()->change();
            });
        }

        $categoryIds = $this->noSubcategoryCategoryIds();
        if ($categoryIds === []) {
            return;
        }

        $subcategoryIds = DB::table('subcategories')
            ->whereIn('category_id', $categoryIds)
            ->pluck('id')
            ->all();

        if ($subcategoryIds !== []) {
            // Keep the category on listings that only had it
            // through their subcategory, then clear the
            // subcategory. Includes soft-deleted listings.
            foreach (DB::table('subcategories')->whereIn('id', $subcategoryIds)->get(['id', 'category_id']) as $subcategory) {
                DB::table('products')
                    ->where('subcategory_id', $subcategory->id)
                    ->whereNull('category_id')
                    ->update(['category_id' => $subcategory->category_id]);
            }
            DB::table('products')
                ->whereIn('subcategory_id', $subcategoryIds)
                ->update(['subcategory_id' => null]);
        }

        // Any listing already pointing at one of the six
        // categories loses its subcategory too, whatever it was.
        DB::table('products')
            ->whereIn('category_id', $categoryIds)
            ->whereNotNull('subcategory_id')
            ->update(['subcategory_id' => null]);

        DB::table('subcategories')
            ->whereIn('category_id', $categoryIds)
            ->delete();

        $this->bumpCatalogCache();
    }

    public function down(): void
    {
        // Re-seed the six categories' old subcategories so the
        // catalog shape returns. Product assignments are not
        // invented: listings nulled by up() stay category only,
        // and subcategory_id stays nullable for them.
        $oldSubcategories = [
            '/fashions' => [
                'Clothing' => '/fashion/clothing',
                'Accessories' => '/fashion/accessories',
                'Beauty' => '/fashion/beauty',
                'Shoes' => '/fashion/shoes',
                'Bags' => '/fashion/bags',
                'Jewelry' => '/fashion/jewelry',
                'Watches' => '/fashion/watches',
            ],
            '/furniture' => [
                'Furniture' => '/furniture/furniture',
                'Appliances' => '/furniture/appliances',
            ],
            '/services' => [
                'Services' => '/services/services',
                'Jobs' => '/services/jobs',
                'Events' => '/services/events',
                'Tutors' => '/services/tutors',
                'Other' => '/services/other',
            ],
            '/jobs' => [
                'Jobs' => '/jobs/jobs',
                'Freelancing' => '/jobs/freelancing',
                'Other' => '/jobs/other',
                'Software' => '/jobs/software',
                'Design' => '/jobs/design',
            ],
            '/books' => [
                'Fiction' => '/books/fiction',
                'Non-Fiction' => '/books/non-fiction',
                'Other' => '/books/other',
            ],
            '/others' => [
                'Other' => '/others/other',
            ],
        ];

        $categoryIdsBySlug = DB::table('categories')->pluck('id', 'slug');
        $now = now();
        foreach ($oldSubcategories as $parentSlug => $subcategories) {
            if (! isset($categoryIdsBySlug[$parentSlug])) {
                continue;
            }
            foreach ($subcategories as $name => $slug) {
                $exists = DB::table('subcategories')->where('slug', $slug)->exists();
                if (! $exists) {
                    DB::table('subcategories')->insert([
                        'category_id' => $categoryIdsBySlug[$parentSlug],
                        'name' => $name,
                        'slug' => $slug,
                        'created_at' => $now,
                        'updated_at' => $now,
                    ]);
                }
            }
        }

        $this->bumpCatalogCache();
    }

    /** @return int[] */
    private function noSubcategoryCategoryIds(): array
    {
        return DB::table('categories')
            ->where(function ($query) {
                $query->whereIn('name', Category::NO_SUBCATEGORY_NAMES)
                    ->orWhereIn('slug', array_map(
                        fn ($slug) => '/'.$slug,
                        Category::NO_SUBCATEGORY_SLUGS
                    ));
            })
            ->pluck('id')
            ->map(fn ($id) => (int) $id)
            ->all();
    }

    private function bumpCatalogCache(): void
    {
        // The deletes above bypass model events, so cached
        // category payloads would keep offering the removed
        // subcategories until they expire.
        try {
            \App\Support\CatalogCache::bumpCategories();
        } catch (\Throwable) {
            // Cache store unavailable during migration; the
            // deploy steps clear the cache as well.
        }
    }
};
