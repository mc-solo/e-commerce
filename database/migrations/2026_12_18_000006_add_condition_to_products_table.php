<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasColumn('products', 'condition')) {
            Schema::table('products', function (Blueprint $table) {
                $table->string('condition')->nullable()->after('description');
            });
        }

        Schema::table('products', function (Blueprint $table) {
            $table->index(['is_active', 'condition', 'created_at'], 'products_active_condition_idx');
            $table->index(['is_active', 'location', 'created_at'], 'products_active_location_idx');
            $table->index(['is_active', 'price'], 'products_active_price_idx');
        });
    }

    public function down(): void
    {
        Schema::table('products', function (Blueprint $table) {
            $table->dropIndex('products_active_condition_idx');
            $table->dropIndex('products_active_location_idx');
            $table->dropIndex('products_active_price_idx');
            $table->dropColumn('condition');
        });
    }
};
