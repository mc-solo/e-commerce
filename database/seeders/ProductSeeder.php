<?php

namespace Database\Seeders;

use App\Models\Product;
use App\Models\ProductImage;
use App\Support\SeedProductImage;
use Database\Factories\ProductFactory;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Storage;

class ProductSeeder extends Seeder
{
    /**
     * Seed demo products with locally generated images.
     *
     * Fresh database: creates 200 products. Existing database: creates
     * nothing new, it repairs product_images rows that point at missing
     * files (the old hardcoded placeholder) by pointing them at the
     * generated seed image for the product title. Safe to rerun:
     *
     *   php artisan db:seed --class=ProductSeeder
     */
    public function run(): void
    {
        // Generate every title image up front (cached, ~15 files).
        foreach (ProductFactory::TITLES as $title) {
            SeedProductImage::ensureForTitle($title);
        }
        SeedProductImage::ensureForTitle(null);

        if (Product::query()->exists()) {
            $this->repairMissingImages();

            return;
        }

        Product::factory(200)->create();
    }

    private function repairMissingImages(): void
    {
        $disk = Storage::disk(ProductImage::disk());
        $repaired = 0;

        ProductImage::query()
            ->with('product:id,title')
            ->chunkById(200, function ($images) use ($disk, &$repaired) {
                foreach ($images as $image) {
                    $title = $image->product?->title;
                    $isSeedRow = str_contains((string) $image->path, 'PRXatXHBohGQHPqhowrXrnOvuqDJEsAxBnlj7PZI')
                        || str_starts_with((string) $image->path, SeedProductImage::DIRECTORY.'/')
                        || in_array($title, ProductFactory::TITLES, true);

                    if (! $isSeedRow) {
                        continue;
                    }

                    $expected = SeedProductImage::ensureForTitle($title);
                    $missing = ! $image->path
                        || ! $disk->exists($image->path)
                        || ! $image->thumb_path
                        || ! $disk->exists($image->thumb_path)
                        || $image->path !== $expected['path'];

                    if ($missing) {
                        $image->update($expected);
                        $repaired++;
                    }
                }
            });

        $this->command?->info("Repaired {$repaired} product image(s) with generated seed art.");
    }
}
