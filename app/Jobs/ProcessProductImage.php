<?php

namespace App\Jobs;

use App\Models\ProductImage;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Queue\Queueable;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Storage;
use Intervention\Image\Drivers\Gd\Driver;
use Intervention\Image\Encoders\WebpEncoder;
use Intervention\Image\ImageManager;
use Throwable;

/**
 * Converts an uploaded product image to WebP variants:
 * full (max 1600px), medium (800px), thumb (400px), quality 80.
 *
 * Runs on the queue so posting stays fast; with QUEUE_CONNECTION=sync
 * (tests, small local setups) it runs inline. Missing or unreadable
 * files (seeded placeholders) are skipped, never fatal.
 */
class ProcessProductImage implements ShouldQueue
{
    use Queueable;

    public const FULL_MAX_WIDTH = 1600;

    public const MEDIUM_MAX_WIDTH = 800;

    public const THUMB_MAX_WIDTH = 400;

    public const QUALITY = 80;

    public int $tries = 3;

    public function __construct(
        public int $productImageId,
    ) {}

    public function handle(): void
    {
        $image = ProductImage::find($this->productImageId);

        if (! $image || ! $image->path) {
            return;
        }

        $disk = ProductImage::disk();
        $storage = Storage::disk($disk);

        try {
            $exists = $storage->exists($image->path);
        } catch (Throwable $e) {
            // Misconfigured disk (e.g. R2 without credentials) must
            // never turn a successful post into a 500.
            Log::warning('ProcessProductImage could not check image', [
                'product_image_id' => $image->id,
                'error' => $e->getMessage(),
            ]);

            return;
        }

        if (! $exists) {
            Log::info('ProcessProductImage skipped, file missing', [
                'product_image_id' => $image->id,
                'path' => $image->path,
            ]);

            return;
        }

        try {
            $manager = new ImageManager(new Driver);
            $source = $manager->read($storage->get($image->path));
        } catch (Throwable $e) {
            Log::warning('ProcessProductImage could not read image', [
                'product_image_id' => $image->id,
                'error' => $e->getMessage(),
            ]);

            return;
        }

        $base = preg_replace('/\.[^.]+$/', '', $image->path);
        $encoder = new WebpEncoder(quality: self::QUALITY);

        $variants = [
            'path' => [$base.'.webp', self::FULL_MAX_WIDTH],
            'medium_path' => [$base.'-medium.webp', self::MEDIUM_MAX_WIDTH],
            'thumb_path' => [$base.'-thumb.webp', self::THUMB_MAX_WIDTH],
        ];

        $updates = [];

        foreach ($variants as $column => [$variantPath, $maxWidth]) {
            $copy = clone $source;

            if ($copy->width() > $maxWidth) {
                $copy->scaleDown(width: $maxWidth);
            }

            try {
                $storage->put($variantPath, (string) $copy->encode($encoder), 'public');
            } catch (Throwable $e) {
                Log::warning('ProcessProductImage could not write variant', [
                    'product_image_id' => $image->id,
                    'error' => $e->getMessage(),
                ]);

                return;
            }
            $updates[$column] = $variantPath;
        }

        $originalPath = $image->path;
        $image->update($updates);

        // Original upload replaced by the capped WebP full variant.
        if ($originalPath !== $updates['path']) {
            try {
                $storage->delete($originalPath);
            } catch (Throwable) {
                // Leftover original is harmless; variants are live.
            }
        }
    }
}
