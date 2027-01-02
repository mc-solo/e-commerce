<?php

namespace Database\Seeders;

use App\Models\Category;
use App\Models\Subcategory;
use Illuminate\Database\Seeder;

class SubCategorySeeder extends Seeder
{
    /**
     * Run the database seeds.
     *
     * Issue #97: only Electronics, Automotives and Houses have
     * subcategories. Fashion & Beauty, Furniture &
     * Appliances, Services, Jobs, Books and Others post with
     * category only, so nothing is seeded for them.
     *
     * @return void
     */
    public function run()
    {
        // Parent slug => its subcategories (name => slug).
        $subcategoriesByParentSlug = [
            '/electronics' => [
                'Mobile Phones' => '/electronics/mobile-phones',
                'Tablets' => '/electronics/tablets',
                'Computers & Laptops' => '/electronics/computers',
                'Gadgets' => '/electronics/gadgets',
            ],
            '/automotives' => [
                'Cars' => '/automotives/cars',
                'Bikes' => '/automotives/bikes',
                'Spare Parts' => '/automotives/spare-parts',
            ],
            '/houses' => [
                'Rent' => '/houses/rent',
                'Sale' => '/houses/sale',
                'Land' => '/houses/land',
            ],
        ];

        // Resolve the parent by slug, not by a hardcoded id: on
        // a database where categories were seeded in a
        // different order, ids would attach subcategories to
        // the wrong category.
        $categoryIdsBySlug = Category::pluck('id', 'slug');

        foreach ($subcategoriesByParentSlug as $parentSlug => $subcategories) {
            if (! isset($categoryIdsBySlug[$parentSlug])) {
                continue;
            }
            foreach ($subcategories as $name => $slug) {
                Subcategory::firstOrCreate(['slug' => $slug], [
                    'category_id' => $categoryIdsBySlug[$parentSlug],
                    'name' => $name,
                    'slug' => $slug,
                ]);
            }
        }
    }
}
