import AppLayout from '@/layouts/app-layout';
import { useForm } from '@inertiajs/react';
import React from 'react';
import { useState } from 'react';
import { X } from 'lucide-react';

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
        condition: 'new' | 'used' | 'refurbished'
        location: string;
        images: Array<{
            path: string;
            is_primary: boolean;
            position: number;
        }>;
    }
}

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
    });

    const [previews, setPreviews] = useState<string[]>(() => {
        if (!product?.images) return [];
        return product.images
            .sort((a, b) => a.position - b.position)
            .map(img => img.path);
    });

    const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const files = Array.from(e.target.files || []);
        if (data.images.length + files.length > 10) return;
        setData('images', [...data.images, ...files]);
        
        const newPreviews = files.map(file => URL.createObjectURL(file));
        setPreviews([...previews, ...newPreviews]);
    };

    const removeImage = (index: number) => {
        const newPreviews = [...previews];
        newPreviews.splice(index, 1);
        setPreviews(newPreviews);

        const newImages = [...data.images];
        newImages.splice(index, 1);
        setData('images', newImages);
    };

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        put(route('products.update', product.id));
    };

    return (
        <AppLayout>
            <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
                <div className="rounded-lg bg-background p-8 shadow-lg">
                    <h2 className="mb-8 text-3xl font-bold text-muted-foreground text-center">Update this item</h2>

                    <form onSubmit={handleSubmit} className="space-y-8">
                        <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
                            {/* Left Column */}
                            <div className="space-y-6">
                                <div className="space-y-2">
                                    <label className="text-sm font-medium text-foreground">Item Name *</label>
                                    <input
                                        value={data.title}
                                        onChange={(e) => setData('title', e.target.value)}
                                        className="w-full rounded-lg border bg-card px-4 py-3 text-foreground focus:border-primary focus:ring-2 focus:ring-primary"
                                        required
                                    />
                                    {errors.title && <p className="text-sm text-destructive">{errors.title}</p>}
                                </div>

                                <div className="space-y-2">
                                    <label className="text-sm font-medium text-foreground">Category *</label>
                                    <select
                                        value={data.category}
                                        onChange={(e) => setData('category', e.target.value as Category)}
                                        className="w-full rounded-lg border bg-card px-4 py-3 text-foreground focus:border-primary focus:ring-2 focus:ring-primary"
                                        required
                                    >
                                        <option value="">Select a category</option>
                                        {categories.map((category) => (
                                            <option key={category} value={category}>
                                                {category.charAt(0).toUpperCase() + category.slice(1)}
                                            </option>
                                        ))}
                                    </select>
                                    {errors.category && <p className="text-sm text-destructive">{errors.category}</p>}
                                </div>

                                <div className="space-y-2">
                                    <label className="text-sm font-medium text-foreground">Brand *</label>
                                    <input
                                        value={data.brand}
                                        onChange={(e) => setData('brand', e.target.value)}
                                        className="w-full rounded-lg border bg-card px-4 py-3 text-foreground focus:border-primary focus:ring-2 focus:ring-primary"
                                        required
                                    />
                                    {errors.brand && <p className="text-sm text-destructive">{errors.brand}</p>}
                                </div>

                                <div className="space-y-2">
                                    <label className="text-sm font-medium text-foreground">Price ($) *</label>
                                    <input
                                        type="number"
                                        value={data.price}
                                        onChange={(e) => setData('price', e.target.value)}
                                        className="w-full rounded-lg border bg-card px-4 py-3 text-foreground focus:border-primary focus:ring-2 focus:ring-primary"
                                        required
                                    />
                                    {errors.price && <p className="text-sm text-destructive">{errors.price}</p>}
                                </div>
                            </div>

                            {/* Right Column */}
                            <div className="space-y-6">
                                <div className="space-y-2">
                                    <label className="text-sm font-medium text-foreground">Condition</label>
                                    <select
                                        value={data.condition}
                                        onChange={(e) => setData('condition', e.target.value as 'new' | 'used' | 'refurbished')}
                                        className="w-full rounded-lg border bg-card px-4 py-3 text-foreground focus:border-primary focus:ring-2 focus:ring-primary"
                                    >
                                        <option value="new">New</option>
                                        <option value="used">Used</option>
                                        <option value="refurbished">Refurbished</option>
                                    </select>
                                </div>

                                <div className="space-y-2">
                                    <label className="text-sm font-medium text-foreground">Location *</label>
                                    <input
                                        value={data.location}
                                        onChange={(e) => setData('location', e.target.value)}
                                        className="w-full rounded-lg border bg-card px-4 py-3 text-foreground focus:border-primary focus:ring-2 focus:ring-primary"
                                        required
                                    />
                                    {errors.location && <p className="text-sm text-destructive">{errors.location}</p>}
                                </div>

                                <div className="space-y-2">
                                    <label className="text-sm font-medium text-foreground">Description</label>
                                    <textarea
                                        value={data.description}
                                        onChange={(e) => setData('description', e.target.value)}
                                        rows={5}
                                        className="w-full rounded-lg border bg-card px-4 py-3 text-foreground focus:border-primary focus:ring-2 focus:ring-primary"
                                    />
                                    {errors.description && <p className="text-sm text-destructive">{errors.description}</p>}
                                </div>

                                <div className="space-y-2">
                                    <label className="text-sm font-medium text-foreground">Photos *</label>
                                    <div className="relative border-2 border-dashed rounded-xl p-8 text-center bg-muted/50">
                                        <input
                                            type="file"
                                            multiple
                                            onChange={handleImageChange}
                                            accept="image/*"
                                            className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                                            disabled={data.images.length >= 10}
                                        />
                                        <div className="space-y-2">
                                            <div className="text-2xl">📷</div>
                                            <p className="font-medium text-foreground">Click to upload or drag and drop</p>
                                            <p className="text-sm text-muted-foreground">
                                                {10 - data.images.length} slots remaining (max 4MB each)
                                            </p>
                                        </div>
                                    </div>
                                    {errors.images && <p className="text-sm text-destructive">{errors.images}</p>}

                                    <div className="grid grid-cols-3 gap-4 mt-4">
                                        {previews.map((preview, index) => (
                                            <div key={index} className="relative aspect-square rounded-lg overflow-hidden shadow-sm group">
                                                <img
                                                    src={preview}
                                                    alt={`Preview ${index + 1}`}
                                                    className="w-full h-full object-cover"
                                                />
                                                <button
                                                    type="button"
                                                    onClick={() => removeImage(index)}
                                                    className="absolute top-1 right-1 bg-destructive text-background rounded-full p-1 hover:bg-destructive/90 transition-colors"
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
                                className="rounded-lg bg-primary px-8 py-2.5 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50 transition-colors"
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