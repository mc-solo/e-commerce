<?php

namespace App\Http\Controllers\MasterAdmin;

use App\Http\Controllers\Controller;
use App\Models\ArchivedListing;
use App\Models\AuditLog;
use App\Models\User;
use App\Support\Analytics;
use App\Support\EthiopianPhone;
use App\Support\Moderation;
use App\Support\Rbac;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Rules;
use Inertia\Inertia;

/**
 * Admin web pages: real analytics dashboard, user management,
 * archived ads. Platform pages (categories, settings, audit)
 * live in AdminPlatformController. Every write is audit-logged.
 */
class AdminHomeController extends Controller
{
    public function dashboard(Request $request)
    {
        if (! $request->user()->canDo('analytics.view')) {
            abort(403, 'Forbidden access');
        }

        return Inertia::render('MasterAdmin/dashboard', [
            'analytics' => Analytics::platform(),
        ]);
    }

    /**
     * Text-only metadata of ads removed after 30 days.
     * Admins see poster contact details; moderators see the
     * metadata with contact details stripped.
     */
    public function archivedListings(Request $request)
    {
        $user = $request->user();
        $full = $user->canDo('archived.view-full');
        if (! $full && ! $user->canDo('archived.view-metadata')) {
            abort(403, 'Staff only.');
        }

        $q = trim((string) $request->input('q', ''));
        $archived = ArchivedListing::query()
            ->when($q !== '', fn ($query) => $query->where(fn ($w) => $w
                ->where('title', 'like', "%{$q}%")
                ->orWhere('poster_name', 'like', "%{$q}%")
                ->when($full, fn ($w) => $w->orWhere('poster_phone', 'like', "%{$q}%")
                    ->orWhere('poster_email', 'like', "%{$q}%"))
                ->orWhere('public_id', 'like', "%{$q}%")
                ->orWhere('category_name', 'like', "%{$q}%")
                ->orWhere('location', 'like', "%{$q}%")))
            ->latest('removed_at')
            ->paginate(20)
            ->withQueryString();

        if (! $full) {
            $archived->getCollection()->transform(function (ArchivedListing $row) {
                $row->poster_phone = null;
                $row->poster_email = null;
                $row->poster_telegram_username = null;

                return $row;
            });
        }

        return Inertia::render('MasterAdmin/archived-listings', [
            'archived' => $archived,
            'q' => $q,
            'can_view_contact' => $full,
        ]);
    }

    public function users(Request $request)
    {
        if (! $request->user()->canDo('users.manage-roles')) {
            abort(403, 'Forbidden access');
        }

        $q = trim((string) $request->input('q', ''));
        $users = User::withTrashed()->with('roles')->withCount('products')
            ->when($q !== '', fn ($query) => $query->where(fn ($w) => $w
                ->where('name', 'like', "%{$q}%")
                ->orWhere('email', 'like', "%{$q}%")
                ->orWhere('phone_number', 'like', "%{$q}%")))
            ->latest()
            ->paginate(15)
            ->withQueryString()
            ->through(fn (User $user) => [
                'id' => $user->id,
                'name' => $user->name,
                'email' => $user->email,
                'phone_number' => $user->phone_number,
                'role' => $user->primaryRole(),
                'roles' => collect($user->normalizedRoleNames())->map(fn ($name) => ['name' => $name])->all(),
                'is_suspended' => $user->isSuspended(),
                'suspension_reason' => $user->suspension_reason,
                'warning_count' => (int) $user->warning_count,
                'products_count' => $user->products_count,
                'deleted_at' => $user->deleted_at?->toIso8601String(),
                'created_at' => $user->created_at?->toIso8601String(),
            ]);

        return Inertia::render('MasterAdmin/users/index', [
            'users' => $users,
            'roles' => collect(Rbac::ROLES)->map(fn ($name) => ['id' => $name, 'name' => $name])->all(),
            'q' => $q,
        ]);
    }

    public function store(Request $request)
    {
        if (! $request->user()->canDo('users.manage-roles')) {
            abort(403, 'Forbidden access');
        }

        $normalizedPhone = EthiopianPhone::normalize($request->input('phone_number') ?? $request->input('phone'));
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

        return redirect()->back()->with('success', 'User created.');
    }

    /** Update name or role. Role changes go through Moderation. */
    public function update(Request $request, User $user)
    {
        if (! $request->user()->canDo('users.manage-roles')) {
            abort(403, 'Forbidden access');
        }

        $validated = $request->validate([
            'name' => ['sometimes', 'required', 'string', 'max:255'],
            'role' => ['sometimes', 'required', Rule::in(Rbac::ROLES)],
        ]);

        if (isset($validated['name'])) {
            $user->update(['name' => $validated['name']]);
        }
        if (isset($validated['role']) && $validated['role'] !== $user->primaryRole()) {
            Moderation::setUserRole($request->user(), $user, $validated['role']);
        }

        return redirect()->back()->with('success', 'User updated.');
    }

    /** Soft delete. Restore is available on the same page. */
    public function destroy(Request $request, User $user)
    {
        if (! $request->user()->canDo('users.delete')) {
            abort(403, 'Forbidden access');
        }
        if ($request->user()->id === $user->id) {
            return back()->with('error', 'You cannot delete your own account here.');
        }
        Moderation::assertNotLastAdmin($user);

        $user->tokens()->delete();
        $user->delete();
        AuditLog::record($request->user(), 'user.deleted', $user);

        return redirect()->back()->with('success', 'User deleted.');
    }

    public function restoreUser(Request $request, int $id)
    {
        if (! $request->user()->canDo('users.restore')) {
            abort(403, 'Forbidden access');
        }
        $user = User::onlyTrashed()->findOrFail($id);
        $user->restore();
        AuditLog::record($request->user(), 'user.restored', $user);

        return redirect()->back()->with('success', 'User restored.');
    }

    public function forceDestroyUser(Request $request, int $id)
    {
        if (! $request->user()->canDo('users.delete')) {
            abort(403, 'Forbidden access');
        }
        $user = User::withTrashed()->findOrFail($id);
        if ($request->user()->id === $user->id) {
            return back()->with('error', 'You cannot delete your own account here.');
        }
        Moderation::assertNotLastAdmin($user);

        $snapshot = ['email' => $user->email, 'role' => $user->primaryRole()];
        $user->tokens()->delete();
        $user->forceDelete();
        AuditLog::record($request->user(), 'user.force_deleted', $user, null, $snapshot);

        return redirect()->back()->with('success', 'User permanently deleted.');
    }
}
