<?php
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;
return new class extends Migration {
    public function up(): void {
        Schema::table('products', function (Blueprint $table) {
            $table->string('tenure', 10)->nullable()->index(); // rent|sale, Houses only
            $table->string('fuel_type', 10)->nullable()->index(); // ev|petrol|diesel|hybrid, Cars only
        });
        Schema::create('watchlist_items', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->foreignId('product_id')->constrained()->cascadeOnDelete();
            $table->timestamps();
            $table->unique(['user_id', 'product_id']);
        });
    }
    public function down(): void {
        Schema::dropIfExists('watchlist_items');
        Schema::table('products', function (Blueprint $table) {
            $table->dropColumn(['tenure', 'fuel_type']);
        });
    }
};
