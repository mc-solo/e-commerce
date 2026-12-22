<?php

namespace App\Http\Controllers\MasterAdmin;

use App\Http\Controllers\Controller;
use App\Http\Requests\Users\StoreUserRequest;
use App\Http\Requests\Users\UpdateUserRequest;
use App\Models\ArchivedListing;
use App\Models\Product;
use App\Models\User;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Spatie\Permission\Models\Role;

class AdminHomeController extends Controller
{
    public function dashboard()
    {
        return Inertia::render(
            'MasterAdmin/dashboard',
        );
    }
    /** Text-only metadata of ads removed after 30 days. Staff roles only. */
    public function archivedListings(Request $request)
    {
        if (! $request->user()?->isStaff()) {
            abort(403, 'Staff only.');
        }

        $q = trim((string) $request->input('q', ''));
        $archived = ArchivedListing::query()
            ->when($q !== '', fn ($query) => $query->where(fn ($w) => $w
                ->where('title', 'like', "%{$q}%")
                ->orWhere('poster_name', 'like', "%{$q}%")
                ->orWhere('poster_phone', 'like', "%{$q}%")
                ->orWhere('poster_email', 'like', "%{$q}%")
                ->orWhere('public_id', 'like', "%{$q}%")
                ->orWhere('category_name', 'like', "%{$q}%")
                ->orWhere('location', 'like', "%{$q}%")))
            ->latest('removed_at')
            ->paginate(20)
            ->withQueryString();

        return Inertia::render('MasterAdmin/archived-listings', [
            'archived' => $archived,
            'q' => $q,
        ]);
    }

    public function users()
    {
        $users = User::with(['roles' => function ($query) {
            $query->select('id', 'name')
                ->without('permissions');
        }])
            ->latest()
            ->paginate(10); // Paginate with 10 items per page

        $roles = Role::get();
        return Inertia::render(
            'MasterAdmin/users/index',
            ['users' => $users, 'roles' => $roles]
        );
    }

    public function store(StoreUserRequest $request)
    {
        $user = User::create([
            'name' => $request->name,
            'phone_number' => $request->phone,
            'email' => $request->email,
            'password' => bcrypt($request->password),
        ]);

        // For simple role system:
        $user->roles()->attach($request->role_id);

        // OR for spatie package:
        $user->assignRole($request->role);
        return redirect()->back()->with('success', 'User created successfully');
    }



    public function update(UpdateUserRequest $request, User $user)
    {
        try {
            $updateData = [
                'name' => $request->name,
            ];

            // Only update password if it was provided and not empty
            if ($request->filled('password')) {
                $updateData['password'] = bcrypt($request->password);
            }
            // Attempt to update the user
            $user->update($updateData);

            // Handle roles if needed (uncomment as needed)
            $user->roles()->sync($request->role_id);
            // or for Spatie:
            $user->assignRole($request->role);

            return redirect()
                ->back()
                ->with('success', 'User updated successfully');
        } catch (\Illuminate\Database\QueryException $e) {
            // Handle database-related errors (e.g., unique constraint violations)
            return redirect()
                ->back()
                ->withInput()
                ->with('error', 'Database error: ' . $e->getMessage());
        } catch (\Exception $e) {
            // Catch any other unexpected errors
            return redirect()
                ->back()
                ->withInput()
                ->with('error', 'An error occurred: ' . $e->getMessage());
        }
    }

    public function destroy(User $user)
    {
        // For simple role system: detach all roles first
        $user->roles()->detach();

        // OR for Spatie package: remove all roles
        $user->syncRoles([]);

        // Delete the user (soft delete if using SoftDeletes)
        $user->delete();

        return redirect()->back()
            ->with('success', 'User deleted successfully');
    }
}
