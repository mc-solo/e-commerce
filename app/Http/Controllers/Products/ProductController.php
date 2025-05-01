<?php

namespace App\Http\Controllers;

use App\Models\Product;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Inertia\Inertia;

class ProductController extends Controller
{
    /**
     * Display product details page
     */
    public function show(Product $product)
    {
        $product->load(['user' => function ($query) {
            $query->select('id', 'name', 'created_at');
        }]);

        // Format for React component
        $formattedProduct = [
            'id' => $product->id,
            'title' => $product->title,
            'description' => $product->description,
            'price' => number_format($product->price, 2),
            'images' => [$product->image_url], // Convert to array for Swiper
            'condition' => 'Used', // Add to migration if needed
            'category' => $product->category,
            'location' => 'New York', // Add location to users table
            'reviewsCount' => 0, // Add reviews relationship
            'seller' => [
                'name' => $product->user->name,
                'rating' => 4.5, // Add rating system
            ],
            'postedDate' => $product->created_at->diffForHumans(),
        ];

        return Inertia::render('ProductDetails', [
            'product' => $formattedProduct,
            'isOwner' => Auth::check() && Auth::id() === $product->user_id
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
            'image' => 'required|image|max:2048',
        ]);

        // Store image
        $imagePath = $request->file('image')->store('products');

        $product = Auth::user()->products()->create([
            ...$validated,
            'image_url' => asset("storage/{$imagePath}"),
            'stock_quantity' => 1,
        ]);

        return redirect()->route('products.show', $product)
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
        ]);

        if ($request->hasFile('image')) {
            Storage::delete($product->image_url);
            $imagePath = $request->file('image')->store('products');
            $validated['image_url'] = asset("storage/{$imagePath}");
        }

        $product->update($validated);

        return back()->with('success', 'Product updated!');
    }

    /**
     * Delete product
     */
    public function destroy(Product $product)
    {
        $this->authorize('delete', $product);
        
        $product->delete();
        return redirect()->route('home')->with('success', 'Product deleted');
    }
}