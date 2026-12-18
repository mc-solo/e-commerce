<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Denormalized category name for search. Meilisearch indexes it as
     * a searchable attribute, and the Scout database driver searches
     * searchable keys as real columns, so it must exist in the table.
     */
    public function up(): void
    {
        Schema::table('products', function (Blueprint $table) {
            $table->string('category_name')->nullable()->after('category_id');
        });

        DB::table('products')
            ->whereNotNull('category_id')
            ->update([
                'category_name' => DB::raw('(select name from categories where categories.id = products.category_id)'),
            ]);
    }

    public function down(): void
    {
        Schema::table('products', function (Blueprint $table) {
            $table->dropColumn('category_name');
        });
    }
};
