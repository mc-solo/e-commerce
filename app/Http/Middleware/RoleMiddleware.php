<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Symfony\Component\HttpFoundation\Response;

class RoleMiddleware
{
    public function handle(Request $request, Closure $next, ...$roles): Response
    {
        if (!Auth::check()) {
            return abort(401, 'Unauthorized access');
        }

        $userRoles = Auth::user()->roles->pluck('name')->toArray();
// dump($userRoles, $roles);
        // Check if any of the user's roles match the required roles
        // if (count(array_intersect($userRoles, $roles)) === 0) {
        //     return abort(403, 'Forbidden access');
        // }

        return $next($request);
    }
}
