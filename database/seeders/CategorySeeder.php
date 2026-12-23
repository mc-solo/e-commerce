<?php

namespace Database\Seeders;

use App\Models\Category;
use Illuminate\Database\Seeder;

class CategorySeeder extends Seeder
{
    /**
     * Run the database seeds.
     *
     * @return void
     */
    public function run()
    {
        $categories = [
            [
                "name" => "Electronics",
                "slug" => "/electronics",
                "icon" => "Smartphone"
            ],
            [
                "name" => "Fashion & Beauty",
                "slug" => "/fashions",
                "icon" => "Shirt"
            ],
            [
                "name" => "Automotives",
                "slug" => "/automotives",
                "icon" => "Car"
            ],
            [
                "name" => "Houses",
                "slug" => "/houses",
                "icon" => "Home"
            ],
            [
                "name" => "Furniture & Appliances",
                "slug" => "/furniture",
                "icon" => "Sofa"
            ],
            [
                "name" => "Services",
                "slug" => "/services",
                "icon" => "Wrench"
            ],
            [
                "name" => "Jobs",
                "slug" => "/jobs",
                "icon" => "Briefcase"
            ],
            [
                "name" => "Books",
                "slug" => "/books",
                "icon" => "BookOpen"
            ],
            [
                "name" => "Others",
                "slug" => "/others",
                "icon" => "LayoutGrid"
            ]
        ];
        
        // Remove duplicates (optional)
        $uniqueCategories = collect($categories)->unique(function ($item) {
            return $item['name'].$item['slug'];
        })->values()->all();

        foreach ($uniqueCategories as $category) {
            Category::firstOrCreate(['slug' => $category['slug']], $category);
        }
    }
}