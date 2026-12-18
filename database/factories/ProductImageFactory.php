<?php

namespace Database\Factories;

use App\Support\SeedProductImage;
use Illuminate\Database\Eloquent\Factories\Factory;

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
        // Locally generated seed art that actually exists on disk.
        // ProductFactory overrides this with title-matched art.
        return [
            'product_id' => null,
            ...SeedProductImage::ensureForTitle(null),
            'position' => $this->faker->randomFloat(0, 0, 5),
            'is_primary' => false,
        ];
    }

    public function forTitle(?string $title): static
    {
        return $this->state(fn (array $attributes) => SeedProductImage::ensureForTitle($title));
    }

    public function primary(): static {
        return $this->state(fn (array $attributes) => [
            'is_primary' => true,
            'position' => 0,
        ]);
    }
}
