<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Resources\StaffUserResource;
use App\Models\AuditLog;
use App\Models\User;
use App\Support\EthiopianPhone;
use App\Support\Moderation;
use App\Support\Rbac;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Rules;
use Illuminate\Validation\ValidationException;

/**
 * Admin account management: create, promote or demote, soft
 * delete, restore, permanently delete. The last admin cannot be
 * demoted or deleted. Every action is audit-logged.
 */
class AdminUserController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        if (! $request->user()->canDo('users.manage-roles')) {
            return $this->forbidden();
        }

        $validated = $request->validate([
            'q' => 'nullable|string|max:255',
            'role' => ['nullable', Rule::in(Rbac::ROLES)],
            'page' => 'nullable|integer|min:1',
            'per_page' => 'nullable|integer|min:1|max:50',
        ]);
        $q = trim((string) ($validated['q'] ?? ''));

        $paginator = User::withTrashed()->with('roles')->withCount('products')
            ->when($q !== '', fn ($query) => $query->where(fn ($w) => $w
                ->where('name', 'like', "%{$q}%")
                ->orWhere('email', 'like', "%{$q}%")
                ->orWhere('phone_number', 'like', "%{$q}%")))
            ->when($validated['role'] ?? null, function ($query, $role) {
                if ($role === 'admin') {
                    $query->whereHas('roles', fn ($r) => $r->whereIn('name', ['admin', 'master_admin']));
                } elseif ($role === 'moderator') {
                    $query->whereHas('roles', fn ($r) => $r->where('name', 'moderator'));
                } else {
                    $query->whereDoesntHave('roles', fn ($r) => $r->whereIn('name', ['admin', 'master_admin', 'moderator']));
                }
            })
            ->latest()
            ->paginate($validated['per_page'] ?? 20, ['*'], 'page', $validated['page'] ?? 1);

        return response()->json([
            'data' => StaffUserResource::collection($paginator->items()),
            'meta' => [
                'current_page' => $paginator->currentPage(),
                'per_page' => $paginator->perPage(),
                'total' => $paginator->total(),
                'last_page' => $paginator->lastPage(),
            ],
        ]);
    }

    public function store(Request $request): JsonResponse
    {
        if (! $request->user()->canDo('users.manage-roles')) {
            return $this->forbidden();
        }

        $normalizedPhone = EthiopianPhone::normalize($request->input('phone_number'));
        if ($normalizedPhone !== null) {
            $request->merge(['phone_number' => $normalizedPhone]);
        }

        $validated = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'email' => ['required', 'string', 'lowercase', 'email', 'max:255', Rule::unique(User::class, 'email')],
            'phone_number' => ['nullable', 'string', EthiopianPhone::rule(), Rule::unique(User::class, 'phone_number')],
            'password' => ['required', 'string', Rules\Password::defaults()],
            'role' => ['required', Rule::in(Rbac::ROLES)],
        ]);

        Rbac::ensureRolesAndPermissions();
        $user = User::create([
            'name' => $validated['name'],
            'email' => $validated['email'],
            'phone_number' => $validated['phone_number'] ?? null,
            'password' => Hash::make($validated['password']),
        ]);
        $user->forceFill(['email_verified_at' => now()])->save();
        $user->syncRoles([$validated['role']]);

        AuditLog::record($request->user(), 'user.created', $user, null, ['role' => $validated['role']]);

        return response()->json([
            'data' => new StaffUserResource($user->load('roles')),
        ], 201);
    }

    public function updateRole(Request $request, User $user): JsonResponse
    {
        if (! $request->user()->canDo('users.manage-roles')) {
            return $this->forbidden();
        }

        $validated = $request->validate([
            'role' => ['required', Rule::in(Rbac::ROLES)],
        ]);

        $user = Moderation::setUserRole($request->user(), $user, $validated['role']);

        return response()->json(['data' => new StaffUserResource($user->load('roles'))]);
    }

    /** Soft delete. Restore brings the account back. */
    public function destroy(Request $request, User $user): JsonResponse
    {
        if (! $request->user()->canDo('users.delete')) {
            return $this->forbidden();
        }
        $this->assertDeletable($request->user(), $user);

        $user->tokens()->delete();
        $user->delete();
        AuditLog::record($request->user(), 'user.deleted', $user);

        return response()->json(['message' => 'User deleted.']);
    }

    public function restore(Request $request, int $id): JsonResponse
    {
        if (! $request->user()->canDo('users.restore')) {
            return $this->forbidden();
        }

        $user = User::onlyTrashed()->find($id);
        if (! $user) {
            return response()->json(['message' => 'Not found.'], 404);
        }

        $user->restore();
        AuditLog::record($request->user(), 'user.restored', $user);

        return response()->json(['data' => new StaffUserResource($user->load('roles'))]);
    }

    /** Permanent delete. Works on live and soft-deleted accounts. */
    public function forceDestroy(Request $request, int $id): JsonResponse
    {
        if (! $request->user()->canDo('users.delete')) {
            return $this->forbidden();
        }

        $user = User::withTrashed()->find($id);
        if (! $user) {
            return response()->json(['message' => 'Not found.'], 404);
        }
        $this->assertDeletable($request->user(), $user);

        $snapshot = ['email' => $user->email, 'role' => $user->primaryRole()];
        $user->tokens()->delete();
        $user->forceDelete();
        AuditLog::record($request->user(), 'user.force_deleted', $user, null, $snapshot);

        return response()->json(['message' => 'User permanently deleted.']);
    }

    private function assertDeletable(User $actor, User $target): void
    {
        if ($actor->id === $target->id) {
            throw ValidationException::withMessages([
                'user' => ['You cannot delete your own account here.'],
            ]);
        }
        Moderation::assertNotLastAdmin($target);
    }

    private function forbidden(): JsonResponse
    {
        return response()->json(['message' => 'Forbidden.'], 403);
    }
}
