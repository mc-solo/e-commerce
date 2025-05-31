<?php

namespace App\Http\Controllers\Moderator;

use App\Http\Controllers\Controller;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Inertia\Inertia;

class ModeratorController extends Controller
{
    public function dashboard()
    {
        return Inertia::render(
            'Moderator/dashboard',
            [
                'auth' => [
                    'user' => Auth::check() ? [
                        'id' => Auth::user()->id,
                        'name' => Auth::user()->name,
                        'email' => Auth::user()->email,
                        'roles' => Auth::user()->roles->pluck('name')->toArray()
                    ] : null
                ]
            ]
        );
    }
}
