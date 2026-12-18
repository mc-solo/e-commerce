<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Str;

return new class extends Migration
{
    /**
     * Canonical product URLs: /products/{title-slug}-{public_id}
     * public_id is a random 8-char code, never reused, so listing
     * URLs are not guessable by incrementing a number, and a deleted
     * listing can never be replaced by a different post at the
     * same address. Soft deletes keep the row for the 410 page.
     */
    public function up(): void
    {
        Schema::table('products', function (Blueprint $table) {
            $table->string('slug')->nullable()->unique()->after('title');
            $table->string('public_id', 8)->nullable()->unique()->after('slug');
            $table->softDeletes();
        });

        $used = [];
        DB::table('products')->orderBy('id')->chunkById(200, function ($products) use (&$used) {
            foreach ($products as $product) {
                do {
                    $publicId = Str::lower(Str::random(8));
                } while (isset($used[$publicId]));
                $used[$publicId] = true;

                $base = Str::slug((string) $product->title);
                $slug = ($base !== '' ? $base : 'listing').'-'.$publicId;

                DB::table('products')->where('id', $product->id)->update([
                    'public_id' => $publicId,
                    'slug' => $slug,
                ]);
            }
        });
    }

    public function down(): void
    {
        Schema::table('products', function (Blueprint $table) {
            $table->dropUnique(['slug']);
            $table->dropUnique(['public_id']);
            $table->dropColumn(['slug', 'public_id', 'deleted_at']);
        });
    }
};
