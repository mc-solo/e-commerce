<?php

namespace App\Http\Controllers\Analytics;
use App\Http\Controllers\Controller;
use App\Models\Product;
use App\Models\ProductImage;
use App\Models\User;

use Inertia\Inertia;
use Illuminate\Http\Request;

class SalesInsightController extends Controller
{
    public function index()
    {
        return Inertia::render('user/sales-insights');
    }
}
