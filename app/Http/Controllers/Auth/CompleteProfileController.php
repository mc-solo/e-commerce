<?php

namespace App\Http\Controllers\Auth;

use App\Http\Controllers\Controller;
use App\Models\User;
use App\Support\EthiopianPhone;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

class CompleteProfileController extends Controller
{
    public function show(Request $request): Response
    {
        $user = $request->user();

        return Inertia::render('auth/complete-profile', [
            'name' => $user->name,
            'email' => $user->email,
            'phoneNumber' => $user->phone_number,
            'phoneVerified' => $user->phone_verified_at !== null,
            'status' => $request->session()->get('status'),
        ]);
    }

    public function update(Request $request): RedirectResponse
    {
        $user = $request->user();

        $normalizedPhone = EthiopianPhone::normalize($request->input('phone_number'));
        if ($normalizedPhone !== null) {
            $request->merge(['phone_number' => $normalizedPhone]);
        }

        $validated = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'email' => [
                'nullable', 'string', 'lowercase', 'email', 'max:255',
                Rule::unique(User::class, 'email')->ignore($user->id),
            ],
            'phone_number' => [
                'nullable', 'string', EthiopianPhone::rule(),
                Rule::unique(User::class, 'phone_number')->ignore($user->id),
            ],
        ], [
            'phone_number.unique' => 'This phone number is already registered to another account.',
            'email.unique' => 'This email is already registered to another account.',
        ]);

        $email = $request->has('email') ? ($validated['email'] ?? null) : $user->email;
        $phone = $request->has('phone_number') ? $normalizedPhone : $user->phone_number;

        // Changing a contact resets its verification; the other verified
        // channel keeps the account usable in the meantime.
        if ($email !== $user->email) {
            $user->email_verified_at = null;
        }
        if ($phone !== $user->phone_number) {
            $user->phone_verified_at = null;
        }

        $user->name = $validated['name'];
        $user->email = $email;
        $user->phone_number = $phone;
        $user->save();

        return redirect()->intended(route('home'))->with('status', 'profile-completed');
    }
}
