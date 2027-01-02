<?php

namespace App\Http\Middleware;

use App\Models\Category;
use App\Support\CatalogCache;
use Illuminate\Foundation\Inspiring;
use Illuminate\Http\Request;
use Illuminate\Support\Str;
use Inertia\Middleware;
use Tighten\Ziggy\Ziggy;

class HandleInertiaRequests extends Middleware
{
    /**
     * The root template that's loaded on the first page visit.
     *
     * @see https://inertiajs.com/server-side-setup#root-template
     *
     * @var string
     */
    protected $rootView = 'app';

    /**
     * Determines the current asset version.
     *
     * @see https://inertiajs.com/asset-versioning
     */
    public function version(Request $request): ?string
    {
        return parent::version($request);
    }

    /**
     * Define the props that are shared by default.
     *
     * @see https://inertiajs.com/shared-data
     *
     * @return array<string, mixed>
     */
    public function share(Request $request): array
    {
        [$message, $author] = str(Inspiring::quotes()->random())->explode('-');

        return [
            ...parent::share($request),
            'categories'=> CatalogCache::rememberCategories('inertia.categories', 3600, fn () => Category::with('subcategories')->get())
            ->map(function ($category) {
                return [
                    'id' => $category->id,
                    'name' => $category->name,
                    'icon' => $category->icon,
                    // Issue #97: false for the six categories
                    // without subcategories; sidebar and post
                    // flow hide subcategory UI for those.
                    'has_subcategories' => $category->hasSubcategories(),
                    'subcategories' => ($category->forbidsSubcategory() ? collect() : $category->subcategories)->map(function ($subcategory) {
                        return [
                            'id' => $subcategory->id,
                            'name' => $subcategory->name,
                            'href' => $subcategory->slug,
                            'icon' => $subcategory->icon,
                        ];
                    }),
                ];
            }),
            'name' => config('app.name'),
            'quote' => ['message' => trim($message), 'author' => trim($author)],
             'auth.user' => fn () => $request->user()
                ? [
                    ...$request->user()->only('id', 'name', 'email', 'phone_number'),
                    'avatar' => $request->user()->avatar_url,
                    'role' => $request->user()->primaryRole(),
                    'roles' => $request->user()->normalizedRoleNames(),
                    'permissions' => $request->user()->permissionNames(),
                    'is_suspended' => $request->user()->isSuspended(),
                    'suspension_reason' => $request->user()->suspension_reason,
                    'warning_count' => (int) ($request->user()->warning_count ?? 0),
                ]
                : null,
              'flash' => fn () => [
                  'success' => $request->session()->get('success'),
                  'error' => $request->session()->get('error'),
              ],
              'announcements' => fn () => \App\Models\Announcement::activeNow()
                  ->latest()->limit(3)->get(['id', 'title', 'body']),
            'ziggy' => fn (): array => [
                ...(new Ziggy)->toArray(),
                'location' => $request->url(),
            ],
            'sidebarOpen' => ! $request->hasCookie('sidebar_state') || $request->cookie('sidebar_state') === 'true',
            // Telegram Login library config for the auth pages. The
            // client ID is public; the secret never leaves the
            // server. The nonce is generated once per session,
            // stored server-side, and checked against the ID token
            // claim when the popup returns.
            'telegram' => fn () => $this->telegramProps($request),
        ];
    }

    /**
     * @return array{client_id: int|null, nonce: string|null}
     */
    private function telegramProps(Request $request): array
    {
        $clientId = config('services.telegram.client_id');
        $authRoutes = ['login', 'profile.complete', 'otp.verify'];

        if (! filled($clientId) || ! $request->routeIs(...$authRoutes)) {
            return ['client_id' => filled($clientId) ? (int) $clientId : null, 'nonce' => null];
        }

        $nonce = $request->session()->get('telegram_login_nonce');

        if (! is_string($nonce) || $nonce === '') {
            $nonce = Str::random(40);
            $request->session()->put('telegram_login_nonce', $nonce);
        }

        return ['client_id' => (int) $clientId, 'nonce' => $nonce];
    }
}
