<?php

namespace App\Http\Controllers;

use App\Http\Controllers\Controller;
use App\Models\Product;
use Illuminate\Support\Facades\Auth;
use Inertia\Inertia;
use Illuminate\Http\Request;

class HomeController extends Controller
{
    /**
     * Display item overview on the /home route
     */
    public function index(Request $request)
    {
        $data = $request->validate([
            'q' => 'nullable|string',
        ]);

        // the basequery wich loads items with their respective images
        $query = Product::with('images')->latest();

        if (!empty($data['q'])) {
            $term = $data['q'];
            $query->where(function ($sub) use ($term) {
                $sub
                    ->where('title', 'like', "%{$term}%")
                    ->orWhere('description', 'like', "%{$term}%");
            });
        }

        $products = $query->select('id', 'title', 'price')->paginate(1000)->appends(['q' => $data['q'] ?? '']);

        return Inertia::render(
            'home', [
                'products' => $products->items(),
                'pagination' => [
                    'total' => $products->total(),
                    'per_page' => $products->perPage(),
                    'current_page' => $products->currentPage(),
                    'last_page' => $products->lastPage(),
                ],
                'search' => $data['q'] ?? '',
            ]
        );
    }
}
