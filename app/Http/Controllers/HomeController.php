<?php

namespace App\Http\Controllers;

use App\Support\CatalogCache;
use App\Support\ProductFilters;
use Illuminate\Http\Request;
use Inertia\Inertia;

class HomeController extends Controller
{
    public function index(Request $request)
    {
        // Web is lenient: a bad filter value in a shared link is
        // dropped, the page still loads. API validates strictly.
        $filters = ProductFilters::fromRequestLenient($request->only([
            'q', 'category_id', 'subcategory_id', 'location',
            'min_price', 'max_price', 'condition', 'sort', 'tenure', 'fuel_type',
        ]));
        $page = max(1, (int) $request->input('page', 1));

        $paginator = CatalogCache::rememberProducts(
            $filters->cacheKey('home', $page, 30),
            120,
            fn () => $filters->paginate(30, $page,
                ['id', 'user_id', 'title', 'slug', 'public_id', 'brand', 'price', 'location', 'condition', 'tenure', 'fuel_type', 'category_id', 'subcategory_id', 'created_at', 'expires_at', 'sold_at', 'is_featured', 'moderation_status'],
                ['images:id,product_id,path,thumb_path,is_primary,position'])
        );

        return Inertia::render('home', [
            'products' => $paginator->items(),
            'pagination' => [
                'total' => $paginator->total(),
                'per_page' => $paginator->perPage(),
                'current_page' => $paginator->currentPage(),
                'last_page' => $paginator->lastPage(),
            ],
            'search' => $filters->q,
            'filters' => [
                'q' => $filters->q,
                'category_id' => $filters->categoryId,
                'subcategory_id' => $filters->subcategoryId,
                'location' => $filters->location,
                'min_price' => $filters->minPrice,
                'max_price' => $filters->maxPrice,
                'condition' => $filters->condition,
                'sort' => $filters->sort,
                'tenure' => $filters->tenure,
                'fuel_type' => $filters->fuelType,
            ],
            'facets' => ProductFilters::facets(),
        ]);
    }
}
