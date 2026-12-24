<?php

namespace App\Http\Middleware;

use App\Support\Rbac;
use Closure;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Symfony\Component\HttpFoundation\Response;

/**
 * Page-level role gate. The legacy master_admin role counts as
 * admin. Fine-grained checks inside controllers use permission
 * names (User::canDo), this only decides who may open a page.
 */
class RoleMiddleware
{
    public function handle(Request $request, Closure $next, ...$roles): Response
    {
        if (! Auth::check()) {
            return abort(401, 'Unauthorized access');
        }

        $userRoles = Auth::user()->normalizedRoleNames();
        $required = array_map(fn ($role) => Rbac::normalizeRoleName($role), $roles);

        if (count(array_intersect($userRoles, $required)) === 0) {
            return abort(403, 'Forbidden access');
        }

        return $next($request);
    }
}
