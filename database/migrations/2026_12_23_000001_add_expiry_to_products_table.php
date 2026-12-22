<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('products', function (Blueprint $table) {
            $table->timestamp('expires_at')->nullable()->index();
            $table->timestamp('images_purged_at')->nullable();
        });

        // Text-only metadata archive: after 30 days the ad and its
        // images are gone; admin keeps who posted what, when, details.
        Schema::create('archived_listings', function (Blueprint $table) {
            $table->id();
            $table->unsignedBigInteger('product_id')->nullable()->index();
            $table->string('public_id')->nullable()->index();
            $table->string('slug')->nullable();
            $table->unsignedBigInteger('user_id')->nullable()->index();
            $table->string('poster_name')->nullable();
            $table->string('poster_phone')->nullable();
            $table->string('poster_email')->nullable();
            $table->string('poster_telegram_username')->nullable();
            $table->string('title');
            $table->string('category_name')->nullable();
            $table->string('subcategory_name')->nullable();
            $table->string('brand')->nullable();
            $table->decimal('price', 14, 2)->nullable();
            $table->boolean('negotiable')->default(false);
            $table->string('condition')->nullable();
            $table->string('location')->nullable();
            $table->text('description')->nullable();
            $table->timestamp('posted_at')->nullable();
            $table->timestamp('expired_at')->nullable();
            $table->timestamp('removed_at')->nullable();
            $table->timestamps();
        });

        // Backfill: every existing listing gets created_at + 30 days.
        DB::table('products')->whereNull('expires_at')->orderBy('id')
            ->chunkById(200, function ($rows) {
                foreach ($rows as $row) {
                    $base = $row->created_at ? strtotime($row->created_at) : time();
                    DB::table('products')->where('id', $row->id)
                        ->update(['expires_at' => date('Y-m-d H:i:s', $base + 30 * 86400)]);
                }
            });
    }

    public function down(): void
    {
        Schema::dropIfExists('archived_listings');
        Schema::table('products', function (Blueprint $table) {
            $table->dropColumn(['expires_at', 'images_purged_at']);
        });
    }
};
