import AppLayout from '@/layouts/app-layout';
import { NavItem } from '@/types';
import { useForm, usePage } from '@inertiajs/react';
import { X } from 'lucide-react';
import React, { useMemo, useState } from 'react';

// type Category = 'electronics' | 'fashion' | 'automotive' | 'houses' | 'home_appliances' | 'services' | 'jobs' | 'books' | 'others';
// const categories: Category[] = ['electronics', 'fashion', 'automotive', 'houses', 'home_appliances', 'services', 'jobs', 'books', 'others'];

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
    const { props } = usePage<{ categories: NavItem[] }>();
    const categories = useMemo(() => props.categories, [props.categories]);
    // const { data, setData, put, processing, errors } = useForm({
    //     title: product.title,
    //     category: product.category,
    //     brand: product.brand,
    //     price: product.price.toString(),
    //     description: product.description,
    //     condition: product.condition,
    //     location: product.location,
    //     images: [] as File[],
    //     removedImages: [] as number[],
    // });
    const { data, setData, post, processing, errors, reset } = useForm({
        _method: 'PUT',
        title: product.title,
        category: product.category,
        brand: product.brand,
        price: product.price.toString(),
        description: product.description,
        condition: product.condition,
        location: product.location,
        images: [] as File[],
        removed_images: [] as number[],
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
        if (previews.length + files.length > 10) {
            alert('Maximum 10 images allowed');
            return;
        }

        const newPreviews = files.map((file) => ({
            path: URL.createObjectURL(file),
            file: file,
        }));

        setData('images', [...data.images, ...files]);
        setPreviews([...previews, ...newPreviews]);
    };

    const removeImage = (index: number) => {
        const previewToRemove = previews[index];
        const newPreviews = [...previews];
        newPreviews.splice(index, 1);

        if (previewToRemove.id) {
            // Existing image - mark for removal
            setData('removed_images', [...data.removed_images, previewToRemove.id]);
        } else if (previewToRemove.file) {
            // New image - remove from files array
            const fileIndex = data.images.findIndex((file) => file.name === previewToRemove.file?.name);
            if (fileIndex !== -1) {
                const newFiles = [...data.images];
                newFiles.splice(fileIndex, 1);
                setData('images', newFiles);
            }
        }

        setPreviews(newPreviews);
    };

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();

        // Create FormData for file upload
        const formData = new FormData();

        // Append all regular fields
        formData.append('title', data.title);
        formData.append('category', data.category);
        formData.append('brand', data.brand);
        formData.append('price', data.price);
        formData.append('description', data.description);
        formData.append('condition', data.condition);
        formData.append('location', data.location);

        // Append removed images
        data.removed_images.forEach((id) => {
            formData.append('removed_images[]', id.toString());
        });

        // Append new images
        data.images.forEach((file) => {
            formData.append('images[]', file);
        });

        // Use Inertia's put method with FormData
        post(route('products.update', product.id), {
            forceFormData: true,
            onSuccess: () => reset('images'),
        });
    };

    return (
        <AppLayout>
            <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
                <div className="bg-background rounded-lg p-8 shadow-lg">
                    <h2 className="text-muted-foreground mb-8 text-center text-3xl font-bold">Update this item</h2>

                    <form onSubmit={handleSubmit} encType="multipart/form-data" className="space-y-8">
                        <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
                            {/* Left Column */}
                            <div className="space-y-6">
                                <div className="space-y-2">
                                    <label className="text-foreground text-sm font-medium">
                                        Item Name *
                                        <input
                                            name="title"
                                            value={data.title}
                                            onChange={(e) => setData('title', e.target.value)}
                                            className="bg-card text-foreground focus:border-primary focus:ring-primary w-full rounded-lg border px-4 py-3 focus:ring-2"
                                            required
                                        />
                                    </label>
                                    {errors.title && <p className="text-destructive text-sm">{errors.title}</p>}
                                </div>

                                <div className="space-y-2">
                                    <label className="text-foreground text-sm font-medium">
                                        Category *
                                        <select
                                            name="category"
                                            value={data.category}
                                            onChange={(e) => setData('category', e.target.value)}
                                            className="bg-card text-foreground focus:border-primary focus:ring-primary w-full rounded-lg border px-4 py-3 focus:ring-2"
                                            required
                                        >
                                            <option value="">Select a category</option>
                                            {categories.map((category) => (
                                                <option key={category.id} value={category.id}>
                                                    {category.name.charAt(0).toUpperCase() + category.name.slice(1)}
                                                </option>
                                            ))}
                                        </select>
                                        {errors.category && <p className="text-destructive text-sm">{errors.category}</p>}
                                    </label>
                                </div>

                                <div className="space-y-2">
                                    <label className="text-foreground text-sm font-medium">
                                        Brand *
                                        <input
                                            name="brand"
                                            value={data.brand}
                                            onChange={(e) => setData('brand', e.target.value)}
                                            className="bg-card text-foreground focus:border-primary focus:ring-primary w-full rounded-lg border px-4 py-3 focus:ring-2"
                                            required
                                        />
                                        {errors.brand && <p className="text-destructive text-sm">{errors.brand}</p>}
                                    </label>
                                </div>

                                <div className="space-y-2">
                                    <label className="text-foreground text-sm font-medium">
                                        Price ($) *
                                        <input
                                            name="price"
                                            type="number"
                                            value={data.price}
                                            onChange={(e) => setData('price', e.target.value)}
                                            className="bg-card text-foreground focus:border-primary focus:ring-primary w-full rounded-lg border px-4 py-3 focus:ring-2"
                                            required
                                        />
                                    </label>
                                    {errors.price && <p className="text-destructive text-sm">{errors.price}</p>}
                                </div>
                            </div>

                            {/* Right Column */}
                            <div className="space-y-6">
                                {/* <div className="space-y-2">
                                    <label className="text-foreground text-sm font-medium">Condition *
                                    <select
                                        name='condition'
                                        value={data.condition}
                                        onChange={(e) => setData('condition', e.target.value as 'new' | 'used' | 'refurbished')}
                                        className="bg-card text-foreground focus:border-primary focus:ring-primary w-full rounded-lg border px-4 py-3 focus:ring-2"
                                    >
                                        <option value="new">New</option>
                                        <option value="used">Used</option>
                                        <option value="refurbished">Refurbished</option>
                                    </select>
                                    </label>
                                    {errors.condition && <p className="text-destructive text-sm">{errors.condition}</p>}
                                </div> */}

                                <div className="space-y-2">
                                    <label className="text-foreground text-sm font-medium">
                                        Location *
                                        <input
                                            name="location"
                                            value={data.location}
                                            onChange={(e) => setData('location', e.target.value)}
                                            className="bg-card text-foreground focus:border-primary focus:ring-primary w-full rounded-lg border px-4 py-3 focus:ring-2"
                                            required
                                        />
                                    </label>
                                    {errors.location && <p className="text-destructive text-sm">{errors.location}</p>}
                                </div>

                                <div className="space-y-2">
                                    <label className="text-foreground text-sm font-medium">
                                        Description *
                                        <textarea
                                            name="description"
                                            value={data.description}
                                            onChange={(e) => setData('description', e.target.value)}
                                            rows={5}
                                            className="bg-card text-foreground focus:border-primary focus:ring-primary w-full rounded-lg border px-4 py-3 focus:ring-2"
                                        />
                                    </label>
                                    {errors.description && <p className="text-destructive text-sm">{errors.description}</p>}
                                </div>

                                <div className="space-y-2">
                                    <label className="text-foreground text-sm font-medium">
                                        Photos *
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
                                    </label>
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
