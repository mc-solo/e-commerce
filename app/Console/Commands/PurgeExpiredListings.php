<?php

namespace App\Console\Commands;

use App\Models\ArchivedListing;
use App\Models\Product;
use App\Models\ProductImage;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\Storage;
use Throwable;

/**
 * 30-day rule: an ad is gone after 30 days. This daily command
 * archives text-only metadata for admin, deletes the image files
 * from storage (the storage saving), deletes image rows and
 * soft-deletes the product so its URL answers 410 Gone.
 * Query-level expiry hides ads immediately at 30 days, even
 * before this job runs.
 */
class PurgeExpiredListings extends Command
{
    protected $signature = 'products:purge-expired';

    protected $description = 'Remove listings older than 30 days, purge their images, archive text metadata for admin';

    public function handle(): int
    {
        $count = 0;

        Product::expired()
            ->whereNull('images_purged_at')
            ->with(['images', 'user', 'subcategory.category'])
            ->chunkById(100, function ($products) use (&$count) {
                foreach ($products as $product) {
                    if (! ArchivedListing::where('product_id', $product->id)->exists()) {
                        ArchivedListing::fromProduct($product);
                    }

                    foreach ($product->images as $image) {
                        try {
                            Storage::disk(ProductImage::disk())->delete(
                                array_filter([$image->path, $image->thumb_path, $image->medium_path])
                            );
                        } catch (Throwable $e) {
                            $this->warn("Image delete failed for product {$product->id}: {$e->getMessage()}");
                        }
                    }
                    $product->images()->delete();
                    $product->forceFill(['images_purged_at' => now()])->saveQuietly();
                    $product->unsearchable();
                    $product->delete();
                    $count++;
                }
            });

        $this->info("Purged {$count} expired listing(s).");

        return self::SUCCESS;
    }
}
