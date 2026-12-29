<?php

namespace App\Http\Controllers\Settings;

use App\Http\Controllers\Controller;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Validation\Rules\Password;
use Inertia\Inertia;
use Inertia\Response;

class PasswordController extends Controller
{
    /**
     * Show the user's password settings page.
     */
    public function edit(Request $request): Response
    {
        return Inertia::render('settings/password', [
            'hasPassword' => $request->user()->hasPassword(),
        ]);
    }
    public function master_edit(Request $request): Response
    {
        return Inertia::render('settings/master-password', [
            'hasPassword' => $request->user()->hasPassword(),
        ]);
    }
    public function moderator_edit(Request $request): Response
    {
        return Inertia::render('settings/moderator-password', [
            'hasPassword' => $request->user()->hasPassword(),
        ]);
    }

    /**
     * Update the user's password.
     */
    public function update(Request $request): RedirectResponse
    {
        // Telegram accounts start without a password; setting the
        // first one does not ask for a current password.
        $validated = $request->validate([
            'current_password' => $request->user()->hasPassword()
                ? ['required', 'current_password']
                : ['nullable'],
            'password' => ['required', Password::defaults(), 'confirmed'],
        ]);

        $request->user()->update([
            'password' => Hash::make($validated['password']),
        ]);

        return back();
    }
}
