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
        $categories =  \Illuminate\Support\Facades\DB::table('subcategories')->pluck('id')->toArray();

        $titles = self::TITLES;

        $brands = ['Sony', 'Samsung', 'Apple', 'Nike', 'Adidas', 'HP', 'Dell', 'Canon', "Levi's", 'Calvin Klein', 'Bosch', 'Philips', 'Toyota', 'Honda', 'LG', 'Zara', 'H&M', 'ASUS', 'Dyson', 'KitchenAid'];

        return [
            'user_id' => User::factory(),
            // Condition was removed (issue #88); column stays nullable.
            'condition' => null,
            'location' => $this->faker->randomElement(\App\Support\EthiopianCities::CITIES),
            'title' => $this->faker->randomElement($titles),
            'subcategory_id' => $this->faker->randomElement($categories),
            'brand' => $this->faker->randomElement($brands),
            'price' => $this->faker->randomFloat(2, 10, 1000),
            'negotiable' => $this->faker->boolean(40),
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
