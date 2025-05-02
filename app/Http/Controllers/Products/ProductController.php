<?php

namespace App\Http\Controllers\Products;

use App\Http\Controllers\Controller;
use App\Models\Product;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Storage;
use Inertia\Inertia;

class ProductController extends Controller
{
    /**
     * Show the form for creating a new product
     */
    public function create()
    {
        return Inertia::render('Products/CreateForm');
    }

    /**
     * Display product details page
     */
    public function show(Product $product)
    {
        $product->load(['user:id,name,created_at']);

        $formattedProduct = [
            'id' => $product->id,
            'title' => $product->title,
            'description' => $product->description,
            'price' => number_format($product->price, 2),
            // 'images' => [$product->],
            'condition' => $product->condition, // Dynamically fetched
            'category' => $product->category,
            'location' => $product->location, // Dynamically fetched
            'reviewsCount' => $product->reviews()->count(), // Assuming a reviews relationship exists
            'seller' => [
                'name' => $product->user->name,
                'rating' => $product->user->rating ?? null, // Assuming a rating system exists
            ],
            'postedDate' => $product->created_at->diffForHumans(),
        ];

        return Inertia::render('ProductDetails', [
            'product' => $formattedProduct,
            'isOwner' => Auth::check() && Auth::id() === $product->user_id,
        ]);
    }

    /**
     * Store new product
     */
    public function store(Request $request)
    {
        $validated = $request->validate([
            'title' => 'required|string|max:255',
            'category' => 'required|in:electronics,fashion,automotive,houses,home_appliances,services,jobs,books,others',
            'brand' => 'required|string|max:255',
            'price' => 'required|numeric|min:0',
            'description' => 'nullable|string',
            'images' => 'required|array|max:10',
            'images.*' => 'image|max:2048', // each image must be an image file and max 2MB
            'condition' => 'required|in:new,used,refurbished',
            'location' => 'required|string|max:255',
        ]);

        // create the product
        $product = Auth::user()->products()->create([
            'title' => $validated['title'],
            'category' => $validated['category'],
            'brand' => $validated['brand'],
            'price' => $validated['price'],
            'description' => $validated['description'],
            'condition' => $validated['condition'],
            'location' => $validated['location'],
        ]);

        // save multiple image uploads to product_images table
        foreach($validated['images'] as $idx=> $file) {
            $path = $file->store('products');
            $product->images()->create([
                'path'=> $path,
                'position'=> $idx,
                'is_primary'=> $idx === 0, // first image is primary 
            ]);
        }
       

        return redirect()
            ->route('products.show', $product)
            ->with('success', 'Product listed successfully!');
    }

    /**
     * Update product
     */
    public function update(Request $request, Product $product)
    {
        $this->authorize('update', $product);

        $validated = $request->validate([
            'title' => 'sometimes|string|max:255',
            'category' => 'sometimes|in:electronics,fashion,automotive,houses,home_appliances,services,jobs,books,others',
            'brand' => 'sometimes|string|max:255',
            'price' => 'sometimes|numeric|min:0',
            'description' => 'nullable|string',
            'image' => 'sometimes|image|max:2048',
            'condition' => 'sometimes|in:new,used,refurbished',
            'location' => 'sometimes|string|max:255',
        ]);

        if ($request->hasFile('image')) {
            // Extract relative path from image_url
            $relativePath = str_replace(asset('storage/'), '', $product->image_url);
            Storage::delete($relativePath);

            $imagePath = $request->file('image')->store('products');
            $validated['path'] = asset("storage/{$imagePath}");
        }

        $product->update($validated);

        return back()->with('success', 'Product updated!');
    }

    /**
     * Show the form for editing a product
     */
    public function edit(Product $product)
    {
        $this->authorize('update', $product);

        return Inertia::render('Products/EditForm', [
            'product' => $product->only([
                'id',
                'title',
                'category',
                'brand',
                'price',
                'description',
                'image_url',
                'condition',
                'location',
            ]),
        ]);
    }

    /**
     * Delete product
     */
    public function destroy(Product $product)
    {
        $this->authorize('delete', $product);

        // Extract relative path from image_url
        $relativePath = str_replace(asset('storage/'), '', $product->image_url);
        Storage::delete($relativePath);

        $product->delete();

        return redirect()->route('home')->with('success', 'Product deleted');
    }
}