import AppLayout from '@/layouts/app-layout';
import { useForm } from '@inertiajs/react';
import { X } from 'lucide-react';
import React, { useState } from 'react';

type Category = 'electronics' | 'fashion' | 'automotive' | 'houses' | 'home_appliances' | 'services' | 'jobs' | 'books' | 'others';
const categories: Category[] = ['electronics', 'fashion', 'automotive', 'houses', 'home_appliances', 'services', 'jobs', 'books', 'others'];

type pageProps = {
    product: {
        id: number;
        title: string;
        category: string;
        brand: string;
        price: number;
        description: string;
        condition: 'new' | 'used' | 'refurbished';
        location: string;
        images: ProductImage[];
        // images: Array<{
        //     id: number;
        //     path: string;
        //     is_primary: boolean;
        //     position: number;
        // }>;
    };
};

type ProductImage = {
    id: number;
    path: string;
    is_primary: boolean;
    position: number;
};

export default function EditForm({ product }: pageProps) {
    const { data, setData, put, processing, errors } = useForm({
        title: product.title,
        category: product.category as Category,
        brand: product.brand,
        price: product.price.toString(),
        description: product.description,
        condition: product.condition,
        location: product.location,
        images: [] as File[],
        removedImages: [] as number[],
    });

    const [previews, setPreviews] = useState<Array<{ id?: number; path: string; file?: File }>>(() => {
        if (!product?.images) return [];
        return product.images
            .sort((a, b) => a.position - b.position)
            .map((img) => ({
                id: img.id,
                path: img.path,
            }));
    });

    const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const files = Array.from(e.target.files || []);
        if (previews.length + files.length > 10) return;

        const newPreviews = files.map((file) => ({
            path: URL.createObjectURL(file),
            file: file,
        }));

        setData('images', [...data.images, ...files]);
        setPreviews([...previews, ...newPreviews]);
    };
    const removeImage = (index: number) => {
        const existingPreviewsCount = product.images.length - data.removedImages.length;
        const newPreviews = [...previews];
        const removedPreview = newPreviews.splice(index, 1)[0];

        if (removedPreview.id) {
            // Existing image: add ID to removedImages
            setData('removedImages', [...data.removedImages, removedPreview.id]);
        } else if (removedPreview.file) {
            // New image: remove from data.images
            const fileIndex = index - existingPreviewsCount;
            if (fileIndex >= 0 && fileIndex < data.images.length) {
                const newImages = [...data.images];
                newImages.splice(fileIndex, 1);
                setData('images', newImages);
            }
        }

        setPreviews(newPreviews);
    };

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        console.log(product.id);
        put(route('products.update', product.id));
    };

    return (
        <AppLayout>
            <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
                <div className="bg-background rounded-lg p-8 shadow-lg">
                    <h2 className="text-muted-foreground mb-8 text-center text-3xl font-bold">Update this item</h2>

                    <form onSubmit={handleSubmit} className="space-y-8">
                        <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
                            {/* Left Column */}
                            <div className="space-y-6">
                                <div className="space-y-2">
                                    <label className="text-foreground text-sm font-medium">Item Name *</label>
                                    <input
                                        value={data.title}
                                        onChange={(e) => setData('title', e.target.value)}
                                        className="bg-card text-foreground focus:border-primary focus:ring-primary w-full rounded-lg border px-4 py-3 focus:ring-2"
                                        required
                                    />
                                    {errors.title && <p className="text-destructive text-sm">{errors.title}</p>}
                                </div>

                                <div className="space-y-2">
                                    <label className="text-foreground text-sm font-medium">Category *</label>
                                    <select
                                        value={data.category}
                                        onChange={(e) => setData('category', e.target.value as Category)}
                                        className="bg-card text-foreground focus:border-primary focus:ring-primary w-full rounded-lg border px-4 py-3 focus:ring-2"
                                        required
                                    >
                                        <option value="">Select a category</option>
                                        {categories.map((category) => (
                                            <option key={category} value={category}>
                                                {category.charAt(0).toUpperCase() + category.slice(1)}
                                            </option>
                                        ))}
                                    </select>
                                    {errors.category && <p className="text-destructive text-sm">{errors.category}</p>}
                                </div>

                                <div className="space-y-2">
                                    <label className="text-foreground text-sm font-medium">Brand *</label>
                                    <input
                                        value={data.brand}
                                        onChange={(e) => setData('brand', e.target.value)}
                                        className="bg-card text-foreground focus:border-primary focus:ring-primary w-full rounded-lg border px-4 py-3 focus:ring-2"
                                        required
                                    />
                                    {errors.brand && <p className="text-destructive text-sm">{errors.brand}</p>}
                                </div>

                                <div className="space-y-2">
                                    <label className="text-foreground text-sm font-medium">Price ($) *</label>
                                    <input
                                        type="number"
                                        value={data.price}
                                        onChange={(e) => setData('price', e.target.value)}
                                        className="bg-card text-foreground focus:border-primary focus:ring-primary w-full rounded-lg border px-4 py-3 focus:ring-2"
                                        required
                                    />
                                    {errors.price && <p className="text-destructive text-sm">{errors.price}</p>}
                                </div>
                            </div>

                            {/* Right Column */}
                            <div className="space-y-6">
                                <div className="space-y-2">
                                    <label className="text-foreground text-sm font-medium">Condition</label>
                                    <select
                                        value={data.condition}
                                        onChange={(e) => setData('condition', e.target.value as 'new' | 'used' | 'refurbished')}
                                        className="bg-card text-foreground focus:border-primary focus:ring-primary w-full rounded-lg border px-4 py-3 focus:ring-2"
                                    >
                                        <option value="new">New</option>
                                        <option value="used">Used</option>
                                        <option value="refurbished">Refurbished</option>
                                    </select>
                                </div>

                                <div className="space-y-2">
                                    <label className="text-foreground text-sm font-medium">Location *</label>
                                    <input
                                        value={data.location}
                                        onChange={(e) => setData('location', e.target.value)}
                                        className="bg-card text-foreground focus:border-primary focus:ring-primary w-full rounded-lg border px-4 py-3 focus:ring-2"
                                        required
                                    />
                                    {errors.location && <p className="text-destructive text-sm">{errors.location}</p>}
                                </div>

                                <div className="space-y-2">
                                    <label className="text-foreground text-sm font-medium">Description</label>
                                    <textarea
                                        value={data.description}
                                        onChange={(e) => setData('description', e.target.value)}
                                        rows={5}
                                        className="bg-card text-foreground focus:border-primary focus:ring-primary w-full rounded-lg border px-4 py-3 focus:ring-2"
                                    />
                                    {errors.description && <p className="text-destructive text-sm">{errors.description}</p>}
                                </div>

                                <div className="space-y-2">
                                    <label className="text-foreground text-sm font-medium">Photos *</label>
                                    <div className="bg-muted/50 relative rounded-xl border-2 border-dashed p-8 text-center">
                                        <input
                                            type="file"
                                            name="images[]"
                                            multiple
                                            onChange={handleImageChange}
                                            accept="image/*"
                                            className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
                                            disabled={data.images.length >= 10}
                                        />
                                        <div className="space-y-2">
                                            <div className="text-2xl">📷</div>
                                            <p className="text-foreground font-medium">Click to upload or drag and drop</p>
                                            <p className="text-muted-foreground text-sm">
                                                {Math.max(10 - previews.length, 0)} slots remaining (max 4MB each)
                                            </p>
                                        </div>
                                    </div>
                                    {errors.images && <p className="text-destructive text-sm">{errors.images}</p>}

                                    <div className="mt-4 grid grid-cols-3 gap-4">
                                        {previews.map((preview, index) => (
                                            <div key={index} className="group relative aspect-square overflow-hidden rounded-lg shadow-sm">
                                                <img src={preview.path} alt={`Preview ${index + 1}`} className="h-full w-full object-cover" />
                                                <button
                                                    type="button"
                                                    onClick={() => removeImage(index)}
                                                    className="bg-destructive text-background hover:bg-destructive/90 absolute top-1 right-1 rounded-full p-1 transition-colors"
                                                >
                                                    <X className="h-4 w-4" />
                                                </button>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            </div>
                        </div>

                        <div className="flex justify-end">
                            <button
                                type="submit"
                                disabled={processing}
                                className="bg-primary text-primary-foreground hover:bg-primary/90 rounded-lg px-8 py-2.5 text-sm font-medium transition-colors disabled:opacity-50"
                            >
                                {processing ? 'Updating...' : 'Update Listing'}
                            </button>
                        </div>
                    </form>
                </div>
            </div>
        </AppLayout>
    );
}
