<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        Schema::create('products', function (Blueprint $table) {
            $table->id();
            $table->string('title');
            $table->enum('category', [
                'electronics',
                'fashion',
                'automotive',
                'houses',
                'home_appliances',
                'services',
                'jobs',
                'books',
                'others',
            ]);
            $table->string('brand');
            $table->decimal('price', 8, 2);
            $table->foreignId('image_id')->nullable()->constrained('product_images')->cascadeOnDelete();
            $table->text('description')->nullable();
            $table->string('condition')->default('New');
            $table->string('location')->nullable();
            $table->decimal('stock_quantity')->default(1);
            $table->boolean('is_active')->default(true);

            $table->decimal('rating', 2, 1)->default(0)->nullable();
            $table->decimal('rating_count')->default(0)->nullable();

            // seller info
            $table->foreignId('user_id')->constrained('users')->cascadeOnDelete();
            $table->timestamps();
        });

        // a separate table for product images [normalization principle]
        Schema::create('product_images', function (Blueprint $table) {
            $table->id();
            $table->foreignId('product_id')->constrained('products')->cascadeOnDelete();
            $table->string('path'); // image path
            $table->decimal('position')->default(0); // for sorting purposes
            $table->boolean('is_primary')->default(false); // for primary image i mean this one's the image that's gonna be shown in the card
            $table->timestamps();
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('products');
        Schema::dropIfExists('product_images');
    }
};
