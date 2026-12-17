<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // Denormalized category so home/API filters, SQL indexes and the
        // search index do not need a join through subcategories.
        if (! Schema::hasColumn('products', 'category_id')) {
            Schema::table('products', function (Blueprint $table) {
                $table->foreignId('category_id')->nullable()->after('subcategory_id')
                    ->constrained('categories')->nullOnDelete();
            });
        }

        DB::table('products')
            ->whereNull('category_id')
            ->orderBy('id')
            ->chunkById(500, function ($products) {
                foreach ($products as $product) {
                    $categoryId = DB::table('subcategories')
                        ->where('id', $product->subcategory_id)
                        ->value('category_id');

                    if ($categoryId) {
                        DB::table('products')->where('id', $product->id)
                            ->update(['category_id' => $categoryId]);
                    }
                }
            });

        Schema::table('products', function (Blueprint $table) {
            $table->index(['category_id', 'created_at'], 'products_category_created_idx');
            $table->index(['subcategory_id', 'created_at'], 'products_subcategory_created_idx');
            $table->index(['user_id', 'created_at'], 'products_user_created_idx');
            $table->index(['is_active', 'created_at'], 'products_active_created_idx');
            $table->index('price', 'products_price_idx');
        });

        Schema::table('subcategories', function (Blueprint $table) {
            $table->index(['category_id', 'position'], 'subcategories_category_position_idx');
        });

        Schema::table('product_images', function (Blueprint $table) {
            $table->index(['product_id', 'position'], 'product_images_product_position_idx');
        });

        Schema::table('otp_codes', function (Blueprint $table) {
            $table->index(['user_id', 'channel', 'created_at'], 'otp_codes_user_channel_created_idx');
            $table->index(['destination', 'created_at'], 'otp_codes_destination_created_idx');
        });
    }

    public function down(): void
    {
        Schema::table('otp_codes', function (Blueprint $table) {
            $table->dropIndex('otp_codes_user_channel_created_idx');
            $table->dropIndex('otp_codes_destination_created_idx');
        });

        Schema::table('product_images', function (Blueprint $table) {
            $table->dropIndex('product_images_product_position_idx');
        });

        Schema::table('subcategories', function (Blueprint $table) {
            $table->dropIndex('subcategories_category_position_idx');
        });

        Schema::table('products', function (Blueprint $table) {
            $table->dropIndex('products_category_created_idx');
            $table->dropIndex('products_subcategory_created_idx');
            $table->dropIndex('products_user_created_idx');
            $table->dropIndex('products_active_created_idx');
            $table->dropIndex('products_price_idx');
            $table->dropConstrainedForeignId('category_id');
        });
    }
};
