<?php

namespace Database\Factories;

use App\Models\Product;
use App\Models\ProductImage;
use App\Models\User;
use App\Support\SeedProductImage;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends \Illuminate\Database\Eloquent\Factories\Factory<\App\Models\Product>
 */
class ProductFactory extends Factory
{
    /**
     * Define the model's default state.
     *
     * @return array<string, mixed>
     */
    protected $model = Product::class;

    public const TITLES = [
        'Wireless Bluetooth Headphones',
        'Stainless Steel Water Bottle',
        'Modern Living Room Sofa',
        'Digital SLR Camera',
        'Organic Cotton Bed Sheets',
        'Electric Coffee Maker',
        'Wireless Charging Pad',
        "Children's Book Collection",
        'Mountain Bike',
        'Smartphone with 128GB Storage',
        'Designer Sunglasses',
        'Kitchen Utensils Set',
        'Portable Bluetooth Speaker',
        'Memory Foam Mattress',
        'Wireless Gaming Mouse',
    ];

    public function definition(): array
    {
        // Issue #97: pick a category first. Only Electronics,
        // Automotives and Houses get a subcategory; the other
        // six seed category-only listings.
        $category = \App\Models\Category::query()->inRandomOrder()->first();
        $subcategoryId = null;
        if ($category && ! $category->forbidsSubcategory()) {
            $subcategoryId = $category->subcategories()->inRandomOrder()->value('id');
        }

        $titles = self::TITLES;

        return [
            'user_id' => User::factory(),
            'location' => $this->faker->randomElement(\App\Support\EthiopianCities::CITIES),
            'title' => $this->faker->randomElement($titles),
            'category_id' => $category?->id,
            'subcategory_id' => $subcategoryId,
            // Brand is Electronics only; factory listings carry none
            // unless a test sets one under Electronics.
            'brand' => null,
            'price' => $this->faker->randomFloat(2, 10, 1000),
            'description' => $this->faker->text(200),
            'is_active' => true,
            'rating' => $this->faker->randomFloat(1, 0, 5),
            'rating_count' => $this->faker->numberBetween(0, 1000),
        ];
    }

    public function configure(): static {
        return $this->afterCreating(function (Product $product) {
            // Seed art matching the product title, generated locally and
            // cached per title, so dev grids never show broken images.
            $image = SeedProductImage::ensureForTitle($product->title);

            ProductImage::factory()->primary()->create([
                'product_id' => $product->id,
                ...$image,
            ]);
            ProductImage::factory(2)->create([
                'product_id' => $product->id,
                ...$image,
            ]);
        });
    }
}
