<?php

namespace Database\Factories;

use App\Models\Product;
use App\Models\ProductImage;
use App\Models\User;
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

    public function definition(): array
    {
        $categories = [
            'electronics',
            'fashion',
            'automotive',
            'houses',
            'home appliances',
            'services',
            'jobs',
            'books',
            'others',
        ];

        $titles = [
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

        $brands = ['Sony', 'Samsung', 'Apple', 'Nike', 'Adidas', 'HP', 'Dell', 'Canon', "Levi's", 'Calvin Klein', 'Bosch', 'Philips', 'Toyota', 'Honda', 'LG', 'Zara', 'H&M', 'ASUS', 'Dyson', 'KitchenAid'];

        return [
            'user_id' => User::factory(),
            'condition' => $this->faker->randomElement(['New', 'Used']),
            'location' => $this->faker->city(),
            'title' => $this->faker->randomElement($titles),
            'category' => $this->faker->randomElement($categories),
            'brand' => $this->faker->randomElement($brands),
            'price' => $this->faker->randomFloat(2, 10, 1000),
            'description' => $this->faker->text(200),
            'is_active' => true,
            'rating' => $this->faker->randomFloat(1, 0, 5),
            'rating_count' => $this->faker->numberBetween(0, 1000),
        ];
    }

    public function configure(): static {
        return $this->afterCreating(function (Product $product){
            ProductImage::factory()->primary()->create([
                'product_id' => $product->id,
            ]);
            ProductImage::factory(2)->create([
                'product_id' => $product->id,
            ]);
        });
    }
}
