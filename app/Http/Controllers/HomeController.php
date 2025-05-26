<?php

namespace App\Http\Controllers;

use App\Http\Controllers\Controller;
use App\Models\Category;
use App\Models\Product;
use Illuminate\Support\Facades\Cache;
use Illuminate\Http\Request;
use Inertia\Inertia;

class HomeController extends Controller
{
    
    public function index(Request $request)
    {
        $data = $request->validate([
            'q' => 'nullable|string',
        ]);

        $term = $data['q'] ?? '';

        $page = $request->input('page', 1);

        $cacheKey = "home.products."
                  . md5($term)
                  . ".page{$page}";
        \Log::info("Cache key: {$cacheKey}");

        $cacheTtlSeconds = 120; // cache duration: 2 minutes

        $paginator = Cache::tags(['products'])
            ->remember(
                $cacheKey,          // unique key
                $cacheTtlSeconds,   // seconds to keep in cache
                function () use ($term) {
                    // our base query
                    $query = Product::with('images')->latest();

                    if (!empty($term)) {
                        $query->where(function ($sub) use ($term) {
                            $sub->where('title', 'like', "%{$term}%")
                                ->orWhere('description', 'like', "%{$term}%")
                                ->orWhere('brand', 'like', "%{$term}%");
                        });
                    }

                    return $query->select('id','title','price','brand')
                                 ->paginate(30)
                                 ->appends(['q' => $term]);
                }
            );
            // dd($paginator);

        return Inertia::render('home', [
            'products'   => $paginator->items(),
            'pagination' => [
                'total'        => $paginator->total(),
                'per_page'     => $paginator->perPage(),
                'current_page'=> $paginator->currentPage(),
                'last_page'    => $paginator->lastPage(),
            ],
            'search'     => $term,
        ]);
    }
}
