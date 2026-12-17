<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Resources\CategoryResource;
use App\Models\Category;
use App\Support\CatalogCache;
use Illuminate\Http\JsonResponse;

class CategoryController extends Controller
{
    public function index(): JsonResponse
    {
        $categories = CatalogCache::rememberCategories(
            'api.categories',
            3600,
            fn () => Category::with('subcategories')->get()
        );

        return response()->json([
            'data' => CategoryResource::collection($categories),
        ]);
    }
}
