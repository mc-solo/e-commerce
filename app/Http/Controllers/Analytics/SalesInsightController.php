<?php

namespace App\Http\Controllers;

use Inertia\Inertia;
use Illuminate\Http\Request;

class SalesInsightController extends Controller
{
    public function index()
    {
        return Inertia::render('user/sales-insights');
    }
}
