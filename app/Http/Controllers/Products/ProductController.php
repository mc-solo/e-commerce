<?php

namespace App\Http\Controllers\Products;

use App\Http\Controllers\Controller;
use App\Models\Product;
use App\Models\Report;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Inertia\Inertia;
use App\Support\CatalogCache;
use App\Support\EthiopianCities;
use App\Support\Moderation;
use App\Support\ProductPosting;

class ProductController extends Controller
{
    /**
     * Show the form for creating a new product
     */
    public function create(Request $request)
    {
        // Gate is at publish (store), not here: sellers can fill the
        // flow first, draft autosaves, then add name and phone.
        return Inertia::render('Products/CreateForm', [
            'cities' => EthiopianCities::all(),
            'can_post' => ProductPosting::canPost($request->user()),
        ]);
    }

    /** Success screen after publish, with share link. Owner only. */
    public function posted(Request $request, Product $product)
    {
        if (! Auth::check() || Auth::id() !== $product->user_id) {
            abort(403, 'Unauthorized action.');
        }
        $product->load('images');

        return Inertia::render('Products/Posted', [
            'product' => [
                'title' => $product->title,
                'price' => (float) $product->price,
                'url' => $product->url,
                'image_url' => ($product->images->firstWhere('is_primary', true) ?? $product->images->first())?->medium_url ?? ($product->images->firstWhere('is_primary', true) ?? $product->images->first())?->url,
                'expires_at' => $product->expires_at?->toIso8601String(),
            ],
        ]);
    }

    /**
     * Public product detail. Canonical URL is the slug; legacy numeric
     * ids and wrong slugs 301 to it. Deleted or inactive listings
     * answer 410 Gone, never a different post.
     */
    public function show(Request $request, Product $product)
    {
        // Hidden or removed listings answer 404 to guests and
        // non-owner regular users. Owner and staff can view them
        // with the moderation status shown.
        if (! $product->visibleTo($request->user())) {
            abort(404);
        }

        if ($product->trashed() || ! $product->is_active || $product->is_expired) {
            return Inertia::render('Products/Gone', [
                'title' => $product->title,
            ])->toResponse($request)->setStatusCode(410);
        }

        $segment = $request->segment(2);
        if ($segment !== $product->slug) {
            return redirect()->to($product->url, 301);
        }

        // Public payload cached 300s (Redis in production), version
        // bumped on save/delete/restore. is_owner is per viewer, so
        // it is added after the cache, never inside it.
        $payload = CatalogCache::rememberProducts('web.detail.'.$product->id, 300, function () use ($product) {
            $product->load([
                'images',
                'category:id,name,slug',
                'subcategory:id,category_id,name,slug',
                'subcategory.category:id,name,slug',
                'user:id,name,email,phone_number,email_verified_at,phone_verified_at,created_at,avatarUrl,telegram_photo_url',
            ]);

            $seller = $product->user;

            return [
                'id' => $product->id,
                'slug' => $product->slug,
                'public_id' => $product->public_id,
                'url' => $product->url,
                'title' => $product->title,
                'description' => $product->description,
                'price' => (float) $product->price,
                'brand' => $product->brand,
                'location' => $product->location,
                'fuel_type' => $product->fuel_type,
                // Issue #97: category is direct, subcategory
                // is null for the six categories without one.
                'category' => $product->category ? [
                    'name' => $product->category->name,
                    'slug' => $product->category->slug,
                ] : null,
                'subcategory' => ($product->subcategory && ! $product->category?->forbidsSubcategory()) ? [
                    'name' => $product->subcategory->name,
                    'slug' => $product->subcategory->slug,
                ] : null,
                'posted_at' => $product->created_at?->toIso8601String(),
                'expires_at' => $product->expires_at?->toIso8601String(),
                'days_remaining' => $product->days_remaining,
                'posted_ago' => $product->created_at?->diffForHumans(),
                'seller' => [
                    'id' => $seller?->id,
                    'name' => $seller?->name,
                    'avatar_url' => $seller?->avatar_url,
                    'phone_number' => $seller?->phone_number,
                    'member_since' => $seller?->created_at?->format('Y'),
                    'listings_count' => $seller ? Product::where('user_id', $seller->id)->where('is_active', true)->publiclyVisible()->notExpired()->count() : 0,
                    'is_verified' => (bool) ($seller && ($seller->email_verified_at || $seller->phone_verified_at)),
                ],
                'images' => $product->images->map(fn ($img) => [
                    'thumb_url' => $img->thumb_url,
                    'medium_url' => $img->medium_url,
                    'url' => $img->url,
                    'is_primary' => (bool) $img->is_primary,
                    'position' => $img->position,
                ])->values()->all(),
            ];
        });

        // One detail page open counts one view, guests and owner
        // included (issue #82). Cards do not prefetch detail, and
        // the slug redirect above returns before counting, so the
        // canonical load is the single count. Reloads that follow
        // an action on this same page (watchlist star, report,
        // mark sold) arrive with a flash message and are not new
        // opens; Inertia partial reloads are not opens either.
        $isActionReload = $request->hasHeader('X-Inertia-Partial-Data')
            || $request->session()->has('success')
            || $request->session()->has('error');
        $viewsCount = $request->isMethod('get') && ! $isActionReload
            ? $product->recordView()
            : (int) ($product->views_count ?? 0);

        $viewer = $request->user();
        $canSeeModeration = $viewer && ($viewer->id === $product->user_id || $viewer->isStaff());

        return Inertia::render('Products/ProductDetails', [
            'product' => [
                ...$payload,
                // Fresh on every render, never from the 300s cache:
                // the seen count this open just incremented, plus
                // the relative posted time and days remaining.
                'views_count' => $viewsCount,
                'days_remaining' => $product->days_remaining,
                'posted_ago' => $product->created_at?->diffForHumans(),
                'is_owner' => Auth::check() && Auth::id() === $product->user_id,
                'is_watchlisted' => Auth::check() && Auth::user()->watchlistProducts()->whereKey($product->id)->exists(),
                'is_sold' => $product->sold_at !== null,
                'sold_at' => $product->sold_at?->toIso8601String(),
                'is_featured' => (bool) $product->is_featured,
                'moderation_status' => $canSeeModeration ? ($product->moderation_status ?? 'visible') : null,
                'moderation_reason' => $canSeeModeration ? $product->moderation_reason : null,
                'can_moderate' => (bool) ($viewer && $viewer->canDo('listings.moderate')),
                // Per viewer, outside the public cache like is_owner:
                // only an admin viewing someone else ad may delete
                // it from detail (issue #92). Guests, moderators,
                // regular users and the owner all get false.
                'can_admin_delete' => (bool) ($viewer && $viewer->isAdmin() && $viewer->id !== $product->user_id),
            ],
        ]);
    }

    /**
     * Store new product
     */
    public function store(Request $request)
    {
        $validated = $request->validate(ProductPosting::storeRules(), ProductPosting::messages());
        $product = ProductPosting::create($request->user(), $validated);

        return redirect()->route('products.posted', $product);
    }

    /**
     * Update product
     */
    public function update(Request $request, Product $product)
    {
        if (! Auth::check() || Auth::id() !== $product->user_id) {
            abort(403, 'Unauthorized action.');
        }

        $validated = $request->validate(ProductPosting::updateRules(), ProductPosting::messages());
        ProductPosting::update($product, $validated, $request);

        return redirect()->to($product->url)->with('success', 'Listing updated.');
    }

    /**
     * Show the form for editing a product
     */
    public function edit(Request $request, Product $product)
    {
        if (! Auth::check() || Auth::id() !== $product->user_id) {
            abort(403, 'Unauthorized action.');
        }

        $product->load(['images', 'category:id,name,slug', 'subcategory:id,category_id,name']);

        return Inertia::render('Products/edit-form', [
            'cities' => EthiopianCities::all(),
            'can_post' => true,
            'product' => [
                'id' => $product->id,
                'title' => $product->title,
                'subcategory_id' => $product->category?->forbidsSubcategory() ? null : $product->subcategory_id,
                'category_id' => $product->category_id ?? $product->subcategory?->category_id,
                'brand' => $product->brand,
                'price' => (float) $product->price,
                'description' => $product->description,
                'fuel_type' => $product->fuel_type,
                'location' => $product->location,
                'url' => $product->url,
                'images' => $product->images->map(fn ($img) => [
                    'id' => $img->id,
                    'url' => $img->medium_url ?? $img->url,
                    'is_primary' => (bool) $img->is_primary,
                    'position' => $img->position,
                ])->values()->all(),
            ],
        ]);
    }

    /**
     * Soft delete a listing. The row and its public_id stay reserved
     * forever, the public URL answers 410 Gone, and no other post
     * can ever take its place. The owner may delete their own ad;
     * an admin may delete any ad (issue #92), which is audit-logged.
     * Moderators and other users get 403, guests are blocked by
     * the auth route group.
     */
    public function destroy(Product $product)
    {
        $user = Auth::user();
        if (! $user || ($user->id !== $product->user_id && ! $user->isAdmin())) {
            abort(403, 'Unauthorized action.');
        }

        $isOwner = $user->id === $product->user_id;
        Moderation::deleteListing($user, $product);

        if ($isOwner) {
            return redirect()->route('sales-insights')->with('success', 'Listing deleted.');
        }

        return redirect()->route('home')->with('success', 'Listing deleted');
    }

    /** Mark own listing sold. It leaves browse; the detail page stays. */
    public function markSold(Request $request, Product $product)
    {
        if (! Auth::check() || Auth::id() !== $product->user_id) {
            abort(403, 'Unauthorized action.');
        }
        if ($product->sold_at === null) {
            $product->forceFill(['sold_at' => now()])->save();
        }

        return back()->with('success', 'Listing marked as sold.');
    }

    public function report(Request $request, Product $product)
    {
        if ($product->user_id === $request->user()->id) {
            return back()->with('error', 'You cannot report your own listing.');
        }
        $validated = $request->validate([
            'reason' => ['required', 'string', 'max:255'],
            'details' => ['nullable', 'string', 'max:2000'],
        ]);
        Report::create([
            'reporter_id' => $request->user()->id,
            'product_id' => $product->id,
            'reported_user_id' => $product->user_id,
            'reason' => $validated['reason'],
            'details' => $validated['details'] ?? null,
            'status' => 'open',
        ]);

        return back()->with('success', 'Report sent. Our team will review it.');
    }

    public function reportSeller(Request $request, User $user)
    {
        if ($user->id === $request->user()->id) {
            return back()->with('error', 'You cannot report yourself.');
        }
        $validated = $request->validate([
            'reason' => ['required', 'string', 'max:255'],
            'details' => ['nullable', 'string', 'max:2000'],
        ]);
        Report::create([
            'reporter_id' => $request->user()->id,
            'reported_user_id' => $user->id,
            'reason' => $validated['reason'],
            'details' => $validated['details'] ?? null,
            'status' => 'open',
        ]);

        return back()->with('success', 'Report sent. Our team will review it.');
    }

    public function showSubcategory($category, $subcategory,$id)
    {
        $term = $id;

        $page = request()->input('page', 1);

        $cacheKey = "subcategory.products."
              . md5($category . '.' . $subcategory . '.' . $term)
              . ".page{$page}";

        $cacheTtlSeconds = 120; // cache duration: 2 minutes

        $paginator = CatalogCache::rememberProducts(
            $cacheKey,
            $cacheTtlSeconds,
            function () use ( $term) {
                // base query: filter by category and subcategory
                $query = Product::with('images')
                ->where('is_active', true)
                ->publiclyVisible()
                ->notExpired()
                ->latest();

                if (!empty($term)) {
                $query->where(function ($sub) use ($term) {
                    $sub->where('subcategory_id', $term);
                });
                }

                return $query->select('id','title','price','brand')
                     ->paginate(30)
                     ->appends(['q' => $term]);
            }
            );
            return Inertia::render('home', [
            'products'   => $paginator->items(),
            'pagination' => [
                'total'        => $paginator->total(),
                'per_page'     => $paginator->perPage(),
                'current_page'=> $paginator->currentPage(),
                'last_page'    => $paginator->lastPage(),
            ],
            // 'search'     => $term,
        ]);
    
    }
}
