<?php

namespace App\Http\Controllers\Settings;

use App\Http\Controllers\Controller;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class AppearanceController extends Controller
{
    public function index(Request $request): Response
    {
        return Inertia::render('settings/appearance');
    }

    public function master_index(Request $request): Response
    {
        return Inertia::render('settings/master-appearance');
    }

    public function moderator_index(Request $request): Response
    {
        return Inertia::render('settings/moderator-appearance');
    }

}
