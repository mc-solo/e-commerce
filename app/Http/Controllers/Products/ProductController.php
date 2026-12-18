<?php

namespace App\Http\Controllers\Products;

use App\Http\Controllers\Controller;
use App\Models\Product;
use App\Models\ProductImage;
use App\Models\Category;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Inertia\Inertia;
use Illuminate\Support\Arr;
use App\Jobs\ProcessProductImage;
use App\Support\CatalogCache;

class ProductController extends Controller
{
    /**
     * Show the form for creating a new product
     */
    public function create()
    {
        // Eager-load categories with their subcategories
        $categories = CatalogCache::rememberCategories('create-form.categories', 3600, fn () => Category::with('subcategories:id,category_id,name')->get(['id', 'name']));
        // dd($categories);
        return Inertia::render('Products/CreateForm', [
            'categories' => $categories,
        ]);
    }

    /**
     * Public product detail. Canonical URL is the slug; legacy numeric
     * ids and wrong slugs 301 to it. Deleted or inactive listings
     * answer 410 Gone, never a different post.
     */
    public function show(Request $request, Product $product)
    {
        if ($product->trashed() || ! $product->is_active) {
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
                'subcategory:id,category_id,name,slug',
                'subcategory.category:id,name,slug',
                'user:id,name,email,phone_number,email_verified_at,phone_verified_at,created_at',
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
                'condition' => $product->condition,
                'category' => $product->subcategory?->category ? [
                    'name' => $product->subcategory->category->name,
                    'slug' => $product->subcategory->category->slug,
                ] : null,
                'subcategory' => $product->subcategory ? [
                    'name' => $product->subcategory->name,
                    'slug' => $product->subcategory->slug,
                ] : null,
                'posted_at' => $product->created_at?->toIso8601String(),
                'posted_ago' => $product->created_at?->diffForHumans(),
                'seller' => [
                    'name' => $seller?->name,
                    'phone_number' => $seller?->phone_number,
                    'member_since' => $seller?->created_at?->format('Y'),
                    'listings_count' => $seller ? Product::where('user_id', $seller->id)->where('is_active', true)->count() : 0,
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

        return Inertia::render('Products/ProductDetails', [
            'product' => [
                ...$payload,
                'is_owner' => Auth::check() && Auth::id() === $product->user_id,
            ],
        ]);
    }

    /**
     * Store new product
     */
    public function store(Request $request)
    {
        $validated = $request->validate([
            'title' => 'required|string|max:255',
            'subcategory_id' => 'required|integer|exists:subcategories,id',
            'brand' => 'required|string|max:255',
            'price' => 'required|numeric|min:0',
            'description' => 'nullable|string',
            'images' => 'required|array|max:10',
            'images.*' => 'image|max:4096',  // each image must be an image file and max 4MB
            'condition' => 'required|in:new,used,refurbished',
            'location' => 'required|string|max:255',
        ]);

        // create the product
        if (!Auth::check()) {
            abort(401, 'You must be logged in to post an item');
        }
        ;

        // partial failures must be rolled back
        $product = DB::transaction(function () use ($validated) {
            $product = Auth::user()->products()->create([
                'title' => $validated['title'],
                'subcategory_id' => $validated['subcategory_id'],
                'brand' => $validated['brand'],
                'price' => $validated['price'],
                'description' => $validated['description'],
                'condition' => $validated['condition'],
                'location' => $validated['location'],
            ]);

            // Update user's total items count
            Auth::user()->increment('total_items_posted_so_far');

            // save multiple image uploads to product_images table
            foreach ($validated['images'] as $idx => $file) {
                $path = $file->store('products', ProductImage::disk());
                $image = $product->images()->create([
                    'path' => $path,
                    'position' => $idx,
                    'is_primary' => $idx === 0,  // first image is primary
                ]);
                // WebP variants on the queue so posting stays fast.
                ProcessProductImage::dispatch($image->id)->afterCommit();
            }

            return $product;
        });


        return redirect()
            ->route('products.show', $product)
            ->with('success', 'Item listed successfully!');
    }

    /**
     * Update product
     */
    public function update(Request $request, Product $product)
    {
        $is_owner = Auth::check() && Auth::id() === $product->user_id;
        if (!$is_owner) {
            abort(403, 'Unauthorized action.');
        }

        $validated = $request->validate([
            'title' => 'required|string|max:255',
            'category' => 'required|exists:categories,id',
            'brand' => 'required|string|max:255',
            'price' => 'required|numeric|min:0',
            'description' => 'nullable|string',
            'condition' => 'required|in:new,used,refurbished',
            'location' => 'required|string|max:255',
            'images.*' => 'nullable|image|max:4096',
            'removed_images.*' => 'nullable|integer|exists:product_images,id',
        ]);

        DB::transaction(function () use ($validated, $request, $product) {
            $product->update([
                'title' => Arr::get($validated, 'title', $product->title),
                'category' => Arr::get($validated, 'category', $product->category),
                'brand' => Arr::get($validated, 'brand', $product->brand),
                'price' => Arr::get($validated, 'price', $product->price),
                'description' => Arr::get($validated, 'description', $product->description),
                'condition' => Arr::get($validated, 'condition', $product->condition),
                'location' => Arr::get($validated, 'location', $product->location),
            ]);

            // Handle image removal
            if (!empty($validated['removed_images'])) {
                $imagesToDelete = $product->images()->whereIn('id', $validated['removed_images'])->get();
                
                // Delete files from storage first
                foreach ($imagesToDelete as $image) {
                    try {
                        Storage::disk(ProductImage::disk())->delete(array_filter([$image->path, $image->thumb_path, $image->medium_path]));
                    } catch (\Exception $e) {
                        // Log the error but continue with database deletion
                        \Log::error("Failed to delete image file: " . $image->path . " - " . $e->getMessage());
                    }
                }
                
                // Then delete from database
                $product->images()->whereIn('id', $validated['removed_images'])->delete();
            }

            // Add new images
            if ($request->hasFile('images')) {
                $maxPosition = $product->images()->max('position') ?? -1;
                foreach ($request->file('images') as $idx => $file) {
                    $path = $file->store('products', ProductImage::disk());
                    $image = $product->images()->create([
                        'path' => $path,
                        'position' => $maxPosition + $idx + 1,
                        'is_primary' => false,
                    ]);
                    ProcessProductImage::dispatch($image->id)->afterCommit();
                }
            }
            
            // Ensure at least one image remains and set primary
            $remainingImages = $product->images()->orderBy('position')->get();
            if ($remainingImages->isEmpty()) {
                throw new \Exception('Product must have at least one image.');
            }
            if (!$remainingImages->where('is_primary', true)->count()) {
                $firstImage = $remainingImages->first();
                $firstImage->update(['is_primary' => true]);
            }

            // Reindex positions
            foreach ($remainingImages as $index => $image) {
                $image->update(['position' => $index]);
            }
        });

        return redirect(route('sales-insights'))->with('success', 'Product updated!');
    }


    /**
     * Show the form for editing a product
     */
    public function edit(Product $product)
    {
        // checks if the authenticated user is the owner of the product
        $is_owner = Auth::check() && Auth::id() === $product->user_id;
        if (!$is_owner) {
            abort(403, 'Unauthorized action.');
        }

        $product->load([
            'images' => function ($query) {
                $query->orderBy('position'); // ensure images are ordered by position
            }
        ]);

        $product->images = $product->images->map(function ($img) {
            return [
                'path' => Storage::url($img->path),
                'is_primary' => $img->is_primary,
                'position' => $img->position,
                'id' => $img->id,  // include ID for removal
            ];
        })->all();

        return Inertia::render('Products/edit-form', [
            'product' => array_merge(
                $product->only([
                    'id',
                    'title',
                    'category',
                    'brand',
                    'price',
                    'description',
                    'condition',
                    'location',
                ]),
                ['images' => $product->images]
            ),
        ]);
    }

    /**
     * Soft delete a listing. The row and its public_id stay reserved
     * forever, the public URL answers 410 Gone, and no other post
     * can ever take its place.
     */
    public function destroy(Product $product)
    {
        if (! Auth::check() || Auth::id() !== $product->user_id) {
            abort(403, 'Unauthorized action.');
        }

        $product->delete();

        return redirect()->route('sales-insights')->with('success', 'Listing deleted.');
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
