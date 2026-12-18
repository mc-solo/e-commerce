<?php

namespace App\Http\Controllers;

use App\Models\Product;
use App\Support\CatalogCache;
use Illuminate\Http\Request;
use Inertia\Inertia;

class HomeController extends Controller
{
    public function index(Request $request)
    {
        $data = $request->validate([
            'q' => 'nullable|string|max:255',
        ]);

        $term = trim($data['q'] ?? '');
        $page = max(1, (int) $request->input('page', 1));

        $paginator = CatalogCache::rememberProducts(
            'home.'.md5($term).".page{$page}",
            120,
            function () use ($term, $page) {
                if ($term !== '') {
                    // Scout: Meilisearch in production, database driver
                    // locally, same code path either way.
                    return Product::search($term)
                        ->where('is_active', true)
                        ->query(fn ($query) => $query->select(['id', 'title', 'slug', 'public_id', 'brand', 'price'])->with('images:id,product_id,path,thumb_path,is_primary,position'))
                        ->paginate(30, 'page', $page)
                        ->appends(['q' => $term]);
                }

                return Product::with('images:id,product_id,path,thumb_path,is_primary,position')
                    ->select(['id', 'title', 'slug', 'public_id', 'brand', 'price', 'created_at'])
                    ->where('is_active', true)
                    ->latest()
                    ->paginate(30, ['*'], 'page', $page);
            }
        );

        return Inertia::render('home', [
            'products' => $paginator->items(),
            'pagination' => [
                'total' => $paginator->total(),
                'per_page' => $paginator->perPage(),
                'current_page' => $paginator->currentPage(),
                'last_page' => $paginator->lastPage(),
            ],
            'search' => $term,
        ]);
    }
}
