<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * Issue #85 simplification (2027-01-02): negotiable, tenure and
 * condition are removed for good. There are no real users yet,
 * so this is a clean destructive drop with no compatibility
 * shims. Brand becomes Electronics only and fuel type Cars
 * only; existing test listings are cleaned to match.
 *
 * Deploy step: run `php artisan migrate` as part of the deploy
 * that ships this code. The dropped columns and their data do
 * not come back on rollback (down() only re-adds empty columns).
 */
return new class extends Migration
{
    public function up(): void
    {
        // Clean existing rows to the new field rules first.
        if (Schema::hasColumn('products', 'brand')) {
            DB::table('products')
                ->where(function ($q) {
                    $q->whereNull('category_name')->orWhere('category_name', '!=', 'Electronics');
                })
                ->update(['brand' => null]);
        }
        if (Schema::hasColumn('products', 'fuel_type') && Schema::hasTable('subcategories')) {
            $carSubcategories = DB::table('subcategories')
                ->join('categories', 'categories.id', '=', 'subcategories.category_id')
                ->where('categories.name', 'Automotives')
                ->where('subcategories.name', 'Cars')
                ->pluck('subcategories.id');
            DB::table('products')
                ->whereNotIn('subcategory_id', $carSubcategories)
                ->update(['fuel_type' => null]);
        }

        // Indexes first, one schema change at a time so SQLite
        // and MySQL both accept the drops.
        foreach (['products_active_condition_idx', 'products_tenure_index'] as $index) {
            try {
                Schema::table('products', fn (Blueprint $table) => $table->dropIndex($index));
            } catch (\Throwable) {
                // Index already gone on this database.
            }
        }
        foreach (['condition', 'negotiable', 'tenure'] as $column) {
            if (Schema::hasColumn('products', $column)) {
                Schema::table('products', fn (Blueprint $table) => $table->dropColumn($column));
            }
        }

        if (Schema::hasTable('archived_listings')) {
            foreach (['negotiable', 'condition'] as $column) {
                if (Schema::hasColumn('archived_listings', $column)) {
                    Schema::table('archived_listings', fn (Blueprint $table) => $table->dropColumn($column));
                }
            }
        }
    }

    public function down(): void
    {
        // Columns come back empty; the dropped data is gone.
        Schema::table('products', function (Blueprint $table) {
            if (! Schema::hasColumn('products', 'condition')) {
                $table->string('condition')->nullable();
            }
            if (! Schema::hasColumn('products', 'negotiable')) {
                $table->boolean('negotiable')->default(false);
            }
            if (! Schema::hasColumn('products', 'tenure')) {
                $table->string('tenure', 10)->nullable();
            }
        });

        if (Schema::hasTable('archived_listings')) {
            Schema::table('archived_listings', function (Blueprint $table) {
                if (! Schema::hasColumn('archived_listings', 'negotiable')) {
                    $table->boolean('negotiable')->default(false);
                }
                if (! Schema::hasColumn('archived_listings', 'condition')) {
                    $table->string('condition')->nullable();
                }
            });
        }
    }
};
