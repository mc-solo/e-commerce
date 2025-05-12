<?php

namespace App\Http\Controllers;

use Inertia\Inertia;
use App\Models\Product;
use App\Http\Controllers\Controller;
use Illuminate\Support\Facades\Auth;

class HomeController extends Controller
{

    /**
     * Display item overview on the /home route
     */
    public function index()
    {
        $products = Product::with('images')
            ->latest()
            ->get(['id', 'title', 'price',]);
        // dd($products);
        return Inertia::render(
            'home', ['products' => $products]
        );
    }
}
