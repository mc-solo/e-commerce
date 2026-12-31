<?php

namespace App\Http\Controllers;

use App\Http\Resources\UserResource;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Validation\Rule;

/**
 * Test-only sign-in for the Playwright automation framework
 * (issue #94). Telegram is the only real sign-in and cannot be
 * automated reliably, so local and testing environments can
 * mint a session or Sanctum token for a seeded etcom.test
 * account by role. Every action 404s outside local/testing,
 * and the routes are only registered there too, so production
 * has no test back door.
 */
class TestingAuthController extends Controller
{
    /** Seeded account per automation role. See UserSeeder. */
    private const ACCOUNTS = [
        'user' => 'user@etcom.test',
        'seller2' => 'seller2@etcom.test',
        'moderator' => 'moderator@etcom.test',
        'admin' => 'admin@etcom.test',
    ];

    public static function enabled(): bool
    {
        return app()->environment(['local', 'testing']);
    }

    /** POST /api/v1/testing/auth/token { role } */
    public function token(Request $request): JsonResponse
    {
        abort_unless(self::enabled(), 404);

        $validated = $request->validate([
            'role' => ['required', 'string', Rule::in(array_keys(self::ACCOUNTS))],
        ]);

        $user = $this->seededUser($validated['role']);
        if (! $user) {
            return $this->missingAccount($validated['role']);
        }

        return response()->json([
            'data' => [
                'user' => new UserResource($user),
                'token' => $user->createToken('playwright')->plainTextToken,
                'token_type' => 'Bearer',
            ],
        ]);
    }

    /** GET /testing/login/{role} for UI tests. */
    public function login(string $role): RedirectResponse|JsonResponse
    {
        abort_unless(self::enabled(), 404);
        abort_unless(array_key_exists($role, self::ACCOUNTS), 404);

        $user = $this->seededUser($role);
        if (! $user) {
            return $this->missingAccount($role);
        }

        Auth::login($user);
        session()->regenerate();

        return redirect('/');
    }

    private function seededUser(string $role): ?User
    {
        return User::where('email', self::ACCOUNTS[$role])->first();
    }

    private function missingAccount(string $role): JsonResponse
    {
        return response()->json([
            'message' => "Seeded {$role} account is missing. Run php artisan db:seed first.",
        ], 404);
    }
}
