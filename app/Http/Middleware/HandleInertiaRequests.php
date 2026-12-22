<?php

namespace App\Http\Middleware;

use App\Models\Category;
use App\Support\CatalogCache;
use Illuminate\Foundation\Inspiring;
use Illuminate\Http\Request;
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
                    'subcategories' => $category->subcategories->map(function ($subcategory) {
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
                ]
                : null,
              'auth.user.roles' => fn () => $request->user()
                ? $request->user()->getRoleNames()
                : null,
              'auth.user.permissions' => fn () => $request->user()
                ? $request->user()->getPermissionNames()
                : null,
            'ziggy' => fn (): array => [
                ...(new Ziggy)->toArray(),
                'location' => $request->url(),
            ],
            'sidebarOpen' => ! $request->hasCookie('sidebar_state') || $request->cookie('sidebar_state') === 'true',
        ];
    }
}
