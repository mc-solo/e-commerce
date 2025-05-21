<?php

namespace Database\Factories;

use Illuminate\Database\Eloquent\Factories\Factory;
use Illuminate\Support\Str;

/**
 * @extends \Illuminate\Database\Eloquent\Factories\Factory<\App\Models\ProductImage>
 */
class ProductImageFactory extends Factory
{
    /**
     * Define the model's default state.
     *
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        // Use a random placeholder image from picsum.photos (free service)
        // $width = 300;
        // $height = 200;
        // // $randomId = rand(1, 100); // some services accept IDs

        return [
            'product_id' => null,
            'path' => "products/PRXatXHBohGQHPqhowrXrnOvuqDJEsAxBnlj7PZI.jpg", // low-res placeholder
            'position' => $this->faker->randomFloat(0, 0, 5),
            'is_primary' => false,
        ];
    }

    public function primary(): static {
        return $this->state(fn (array $attributes) => [
            'is_primary' => true,
            'position' => 0,
        ]);
    }
}
