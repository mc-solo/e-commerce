<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        Schema::table('products', function (Blueprint $table) {
            // $table->index('title');
            // $table->fullText('title');
            // $table->fullText('description');
            // $table->index('description');
            // $table->index('subcategory_id');
            // $table->index('brand');
            // $table->index('location');
            // $table->index('price');
            // $table->index('created_at');
            
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('products', function (Blueprint $table) {
            // $table->dropIndex('title');
            // $table->dropFullText('title');
            // $table->dropIndex('subcategory_id');
            // $table->dropIndex('brand');
            // $table->dropIndex('loaction');
            // $table->dropIndex('price');
            // $table->dropIndex('created_at');
        });
    }
};
