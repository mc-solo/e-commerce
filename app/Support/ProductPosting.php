<?php

namespace App\Support;

use App\Jobs\ProcessProductImage;
use App\Models\Category;
use App\Models\Product;
use App\Models\ProductImage;
use App\Models\Subcategory;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\ValidationException;

/**
 * One posting implementation for web and API v1 (issue #50).
 * Max 6 photos: enough to trust a listing, light on mobile data.
 * Images are files on disk or R2, never database blobs. The
 * database only stores paths and order in product_images.
 */
class ProductPosting
{
    public const MAX_IMAGES = 6;
    public const MAX_IMAGE_KB = 4096;

    /**
     * Plain-language messages shared by web and API v1, mirrored
     * word for word in resources/js/lib/post-validation.ts so the
     * inline error and the server error are the same sentence.
     */
    public static function messages(): array
    {
        return [
            'title.required' => 'Title is required.',
            'title.min' => 'Title must be at least 3 characters.',
            'title.max' => 'Title must be 255 characters or less.',
            'subcategory_id.exists' => 'Choose a subcategory for this listing.',
            'category_id.exists' => 'Choose a category for this listing.',
            'brand.max' => 'Brand must be 255 characters or less.',
            'price.required' => 'Price is required.',
            'price.numeric' => 'Enter a valid price in ETB, numbers only.',
            'price.min' => 'Price cannot be less than ETB 0.',
            'price.max' => 'Price must be ETB 999,999,999 or less.',
            'description.max' => 'Description must be 5000 characters or less.',
            'location.required' => 'Location is required. Choose where the item is.',
            'location.max' => 'Location must be 255 characters or less.',
            'images.required' => 'Add at least one photo.',
            'images.min' => 'Add at least one photo.',
            'images.max' => 'A listing can have at most 6 photos.',
            'images.*.image' => 'Each photo must be an image file, for example JPG, PNG or WebP.',
            'images.*.max' => 'Each photo must be 4 MB or less. Try a smaller photo.',
            'fuel_type.in' => 'Choose a valid fuel type.',
        ];
    }

    /**
     * One shared rule set for web and API v1 (issue #85).
     * Simplified fields (2027-01-02): location, photos,
     * category, title, description and price for every
     * listing, subcategory for Electronics, Automotives and
     * Houses only (issue #97, required there, rejected for
     * the other six), brand for Electronics only and fuel type
     * for Cars only (enforced in fields()). Negotiable, tenure
     * and condition are removed, columns dropped, no shims:
     * there are no real users yet.
     */
    private static function baseRules(): array
    {
        return [
            'title' => 'required|string|min:3|max:255',
            'subcategory_id' => 'nullable|integer|exists:subcategories,id',
            'category_id' => 'nullable|integer|exists:categories,id',
            'brand' => 'nullable|string|max:255',
            'price' => 'required|numeric|min:0|max:999999999',
            'description' => 'nullable|string|max:5000',
            'location' => 'required|string|max:255',
            'fuel_type' => 'nullable|in:ev,petrol,diesel,hybrid',
        ];
    }

    /** Validation rules shared by create (web + API). */
    public static function storeRules(): array
    {
        return [
            ...self::baseRules(),
            'images' => 'required|array|min:1|max:'.self::MAX_IMAGES,
            'images.*' => 'image|max:'.self::MAX_IMAGE_KB,
            // Index into images[] chosen as the cover photo.
            'cover_index' => 'nullable|integer|min:0|max:'.(self::MAX_IMAGES - 1),
        ];
    }

    /** Validation rules shared by update (web + API). */
    public static function updateRules(): array
    {
        return [
            ...self::baseRules(),
            'images' => 'nullable|array|max:'.self::MAX_IMAGES,
            'images.*' => 'image|max:'.self::MAX_IMAGE_KB,
            'removed_images' => 'nullable|array',
            'removed_images.*' => 'integer|exists:product_images,id',
            // Ordered tokens: "existing:{id}" or "new:{index into images}".
            'image_order' => 'nullable|array|max:'.self::MAX_IMAGES,
            'image_order.*' => 'string|max:32',
            'cover_index' => 'nullable|integer|min:0|max:'.(self::MAX_IMAGES - 1),
        ];
    }

    private static function fields(array $validated): array
    {
        // Issue #97: only Electronics, Automotives and Houses
        // have subcategories, and posting there requires one
        // that belongs to the chosen category. Fashion &
        // Beauty, Furniture & Appliances, Services, Jobs, Books
        // and Others post with category only: a sent
        // subcategory_id is rejected, never silently replaced
        // or dropped. There is no first-subcategory fallback.
        $subcategory = ! empty($validated['subcategory_id'])
            ? Subcategory::with('category')->find($validated['subcategory_id'])
            : null;
        $category = ! empty($validated['category_id'])
            ? Category::find($validated['category_id'])
            : $subcategory?->category;

        if (! $category) {
            throw ValidationException::withMessages(['category_id' => 'Choose a category for this listing.']);
        }
        if ($category->forbidsSubcategory() && $subcategory) {
            throw ValidationException::withMessages([
                'subcategory_id' => $category->name.' listings do not use a subcategory. Remove subcategory_id and post with category only.',
            ]);
        }
        if ($subcategory && (int) $subcategory->category_id !== (int) $category->id) {
            throw ValidationException::withMessages([
                'subcategory_id' => 'That subcategory does not belong to the chosen category. Choose a subcategory under '.$category->name.'.',
            ]);
        }
        // The three seeded categories always require one. A
        // category an admin created later requires one only
        // while it actually has subcategories to choose from.
        $requiresSubcategory = $category->requiresSubcategory()
            || (! $category->forbidsSubcategory() && $category->subcategories()->exists());
        if ($requiresSubcategory && ! $subcategory) {
            throw ValidationException::withMessages([
                'subcategory_id' => 'Choose a subcategory for this '.$category->name.' listing.',
            ]);
        }

        $categoryName = $category->name;
        $isElectronics = $categoryName === 'Electronics';
        // Fuel type only makes sense for cars. Bikes and spare
        // parts under Automotives post without it.
        $isCars = $categoryName === 'Automotives' && $subcategory?->name === 'Cars';
        $brand = filled($validated['brand'] ?? null) ? trim($validated['brand']) : null;
        if ($brand !== null && ! $isElectronics) {
            throw ValidationException::withMessages(['brand' => 'Brand is only for Electronics listings.']);
        }
        if ($isCars && empty($validated['fuel_type'])) {
            throw ValidationException::withMessages(['fuel_type' => 'Choose the fuel type for a car listing.']);
        }
        if (! $isCars && filled($validated['fuel_type'] ?? null)) {
            throw ValidationException::withMessages(['fuel_type' => 'Fuel type is only for car listings.']);
        }

        return [
            'title' => trim($validated['title']),
            'category_id' => $category->id,
            'subcategory_id' => $subcategory?->id,
            'brand' => $brand,
            'price' => $validated['price'],
            'description' => filled($validated['description'] ?? null) ? trim($validated['description']) : null,
            'fuel_type' => $isCars ? $validated['fuel_type'] : null,
            'location' => trim($validated['location']),
        ];
    }

    public static function create(User $user, array $validated): Product
    {
        return DB::transaction(function () use ($user, $validated) {
            $product = $user->products()->create(self::fields($validated));
            $user->increment('total_items_posted_so_far');

            $files = array_values($validated['images']);
            $cover = (int) ($validated['cover_index'] ?? 0);
            if (isset($files[$cover]) && $cover !== 0) {
                $coverFile = $files[$cover];
                unset($files[$cover]);
                $files = [$coverFile, ...array_values($files)];
            }
            foreach ($files as $idx => $file) {
                self::storeImage($product, $file, $idx);
            }

            return $product;
        });
    }

    public static function update(Product $product, array $validated, Request $request): Product
    {
        return DB::transaction(function () use ($product, $validated, $request) {
            $product->update(self::fields($validated));

            $removed = collect($validated['removed_images'] ?? [])
                ->map(fn ($id) => (int) $id)->all();

            if ($removed) {
                $toDelete = $product->images()->whereIn('id', $removed)->get();
                foreach ($toDelete as $image) {
                    Storage::disk(ProductImage::disk())->delete(
                        array_filter([$image->path, $image->thumb_path, $image->medium_path])
                    );
                }
                $product->images()->whereIn('id', $removed)->delete();
            }

            $newFiles = array_values($request->file('images') ?? []);
            $order = $validated['image_order'] ?? null;

            if ($order) {
                // Apply the exact order the seller arranged. First is cover.
                $kept = $product->images()->get()->keyBy('id');
                $position = 0;
                $usedNew = [];

                foreach ($order as $token) {
                    if (str_starts_with($token, 'existing:')) {
                        $id = (int) substr($token, 9);
                        if ($kept->has($id)) {
                            $kept[$id]->update(['position' => $position, 'is_primary' => $position === 0]);
                            $position++;
                        }
                    } elseif (str_starts_with($token, 'new:')) {
                        $idx = (int) substr($token, 4);
                        if (isset($newFiles[$idx]) && ! isset($usedNew[$idx])) {
                            self::storeImage($product, $newFiles[$idx], $position);
                            $usedNew[$idx] = true;
                            $position++;
                        }
                    }
                }

                // Any new file the order missed still gets appended.
                foreach ($newFiles as $idx => $file) {
                    if (! isset($usedNew[$idx])) {
                        self::storeImage($product, $file, $position++);
                    }
                }
            } else {
                $next = (int) ($product->images()->max('position') ?? -1) + 1;
                foreach ($newFiles as $file) {
                    self::storeImage($product, $file, $next++);
                }
            }

            $remaining = $product->images()->orderBy('position')->get();
            if ($remaining->isEmpty()) {
                throw ValidationException::withMessages([
                    'images' => 'Add at least one photo.',
                ]);
            }
            if ($remaining->count() > self::MAX_IMAGES) {
                throw ValidationException::withMessages([
                    'images' => 'A listing can have at most '.self::MAX_IMAGES.' photos.',
                ]);
            }

            if (! $order && isset($validated['cover_index'])) {
                $cover = (int) $validated['cover_index'];
                if ($remaining->has($cover) && $cover !== 0) {
                    $coverImage = $remaining->pull($cover);
                    $remaining = collect([$coverImage])->merge($remaining->values());
                }
            }

            foreach ($remaining->values() as $index => $image) {
                $image->update(['position' => $index, 'is_primary' => $index === 0]);
            }

            return $product->refresh();
        });
    }

    private static function storeImage(Product $product, $file, int $position): void
    {
        try {
            $path = $file->store('products', ProductImage::disk());
        } catch (\Throwable $e) {
            throw ValidationException::withMessages([
                'images' => 'Photos could not be uploaded right now. Your draft is saved, please try again.',
            ]);
        }
        if (! $path) {
            throw ValidationException::withMessages([
                'images' => 'Photos could not be uploaded right now. Your draft is saved, please try again.',
            ]);
        }
        $image = $product->images()->create([
            'path' => $path,
            'position' => $position,
            'is_primary' => $position === 0,
        ]);
        // WebP variants (400/800/1600) on the queue, posting stays fast.
        ProcessProductImage::dispatch($image->id)->afterCommit();
    }

    /**
     * Posting gate: name plus a verified phone number (shared
     * through Telegram login), checked at publish time.
     */
    public static function canPost(?User $user): bool
    {
        return $user && filled($user->name) && $user->phone_verified_at !== null;
    }
}
