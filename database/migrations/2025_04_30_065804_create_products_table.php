f<?php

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
                'home appliances',
                'services',
                'jobs',
                'books',
                'others',
            ]);
            $table->string('brand');
            $table->decimal('price', 8, 2);
            $table->text('description')->nullable();
            $table->string('condition')->default('New');
            $table->string('location')->nullable();
            $table->boolean('is_active')->default(true);
            $table->foreignId('images')->constrained('product_images')->cascadeOnDelete();

            $table->decimal('rating', 2, 1)->default(0)->nullable();
            $table->decimal('rating_count')->default(0)->nullable();

            // seller info
            $table->foreignId('user_id')->constrained('users')->cascadeOnDelete();
            $table->timestamps();
        });

    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('products');
    }
};
