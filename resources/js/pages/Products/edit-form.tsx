import AppLayout from '@/layouts/app-layout';
import { useForm } from '@inertiajs/react';
import React, { useState } from 'react';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';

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
            path:string;
             is_primary: boolean;
             position: number;
            }>;
    }
}

export default function EditForm({product}: pageProps) {
    const handleConditionChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
        const value = e.target.value as 'new' | 'used' | 'refurbished';
        setData('condition', value);
    };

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

    const [currentStep, setCurrentStep] = useState(1);
    // previews
    const [previews, setPreviews] = useState<string[]>(() => {
        if (!product || !product.images) return [];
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

    // validate step 1
    const validateStep1 = () => {
        const {title, category, brand, price} = data;
        if(!title || !category || !brand || !price) {
            return false;
        }
        return true;
    }

    // there should be at least 1 image
    const validateStep2 = () => {
        if(data.images.length === 0) {
            return false;
        }

        return true;
    }


    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        if ( currentStep === 1) {
            if (!validateStep1()) {
                return;
            }
            nextStep();
            return;
        }

        if (currentStep === 2) {
            if (!validateStep2()) {
                return;
            }
            nextStep();
            return;
        }

        put(route('products.update', product.id),);
    };

    const handleKeyDown: React.KeyboardEventHandler = (e) => {
        if(e.key === 'Enter' && currentStep < 3) {
            e.preventDefault();
        }
    };

    const nextStep = () => {
        if (currentStep === 1 && !validateStep1()) return;
        if (currentStep === 2 && !validateStep2()) return;

        setCurrentStep(prev => Math.min(prev + 1, 3));
    };
    const prevStep = () => setCurrentStep(prev => Math.max(prev - 1, 1));

    return (
        <AppLayout>
            <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
                <div className="rounded-lg bg-background p-8 shadow-lg">
                    <h2 className="mb-8 text-3xl font-bold text-muted-foreground text-center">Update this item</h2>

                    {/* Step Indicator */}
                    <div className="mb-8 flex items-center justify-center">
                        {[1, 2, 3].map((step) => (
                            <div key={step} className="flex items-center">
                                <div className={`h-8 w-8 rounded-full flex items-center justify-center 
                                    ${currentStep >= step ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground'}`}>
                                    {step}
                                </div>
                                {step < 3 && (
                                    <div className={`w-16 h-1 ${currentStep > step ? 'bg-primary' : 'bg-muted'}`} />
                                )}
                            </div>
                        ))}
                    </div>

                    <form 
                    onSubmit={handleSubmit}
                    encType='multipart/form-data'
                      className="space-y-8">
                        {/* Step 1: Basic Information */}
                        {currentStep === 1 && (
                            <div className="space-y-6">
                                <h3 className="text-xl font-semibold text-foreground">Item Details</h3>
                                <div className="grid grid-cols-1 gap-6">
                                    <div className="space-y-2">
                                        <label className="text-sm font-medium text-foreground">Item Name</label>
                                        <input
                                            onKeyDown={handleKeyDown}
                                            value={data.title}
                                            onChange={(e) => setData('title', e.target.value)}
                                            className="w-full rounded-lg border bg-card px-4 py-3 text-foreground focus:border-primary focus:ring-2 focus:ring-primary"
                                            required
                                        />
                                        {errors.title && <p className="text-sm text-destructive">{errors.title}</p>}
                                    </div>

                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                        <div className="space-y-2">
                                            <label className="text-sm font-medium text-foreground">Category</label>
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
                                            <label className="text-sm font-medium text-foreground">Brand</label>
                                            <input
                                                onKeyDown={handleKeyDown}
                                                value={data.brand}
                                                onChange={(e) => setData('brand', e.target.value)}
                                                className="w-full rounded-lg border bg-card px-4 py-3 text-foreground focus:border-primary focus:ring-2 focus:ring-primary"
                                                required
                                            />
                                            {errors.brand && <p className="text-sm text-destructive">{errors.brand}</p>}
                                        </div>

                                        <div className="space-y-2">
                                            <label className="text-sm font-medium text-foreground">Price ($)</label>
                                            <input
                                                onKeyDown={handleKeyDown}
                                                type="number"
                                                value={data.price}
                                                onChange={(e) => setData('price', e.target.value)}
                                                className="w-full rounded-lg border bg-card px-4 py-3 text-foreground focus:border-primary focus:ring-2 focus:ring-primary"
                                                required
                                            />
                                            {errors.price && <p className="text-sm text-destructive">{errors.price}</p>}
                                        </div>

                                        <div className="space-y-2">
                                            <label className="text-sm font-medium text-foreground">Condition</label>
                                            <select
                                                value={data.condition}
                                                onChange={(e) => setData('condition', e.target.value as 'new' | 'used' | 'refurbished')}
                                                className="w-full rounded-lg border bg-card px-4 py-3 text-foreground focus:border-primary focus:ring-2 focus:ring-primary"
                                            >
                                                <option value="new">New</option>
                                                <option value="used">Used</option>
                                                <option value="refurbished">Refubrished</option>
                                            </select>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        )}

                        {/* Step 2: Images */}
                        {currentStep === 2 && (
                            <div className="space-y-6">
                                <h3 className="text-xl font-semibold text-muted-foreground text-center">update items photos</h3>
                                <div className="space-y-4">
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

                                    <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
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
                                                    className="absolute top-1 right-1 bg-destructive text-background rounded-full p-1 hover:bg-destructive transition-colors"
                                                >
                                                    <X className="h-4 w-4" />
                                                </button>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            </div>
                        )}

                        {/* Step 3: Final Details */}
                        {currentStep === 3 && (
                            <div className="space-y-6">
                                <h3 className="text-xl font-semibold text-foreground">Final Details</h3>
                                <div className="grid grid-cols-1 gap-6">
                                    <div className="space-y-2">
                                        <label className="text-sm font-medium text-foreground">Location</label>
                                        <input
                                            onKeyDown={handleKeyDown}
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
                                            onKeyDown={handleKeyDown}
                                            value={data.description}
                                            onChange={(e) => setData('description', e.target.value)}
                                            rows={5}
                                            className="w-full rounded-lg border bg-card px-4 py-3 text-foreground focus:border-primary focus:ring-2 focus:ring-primary"
                                        />
                                        {errors.description && <p className="text-sm text-destructive">{errors.description}</p>}
                                    </div>
                                </div>
                            </div>
                        )}

                        {/* Navigation Controls */}
                        <div className="flex flex-col-reverse sm:flex-row justify-between gap-4">
                            <button
                                type="button"
                                onClick={prevStep}
                                disabled={currentStep === 1}
                                className="inline-flex items-center justify-center gap-2 rounded-lg px-5 py-2.5 text-sm font-medium text-primary disabled:opacity-50 hover:bg-accent sm:w-auto w-full"
                            >
                                <ChevronLeft className="h-4 w-4" />
                                Previous
                            </button>

                            {currentStep < 3 ? (
                                <button
                                    type="button"
                                    onClick={nextStep}
                                    className="inline-flex items-center justify-center gap-2 rounded-lg bg-primary px-5 py-2.5 text-sm font-medium text-primary-foreground hover:bg-primary/90 sm:w-auto w-full"
                                >
                                    Next
                                    <ChevronRight className="h-4 w-4" />
                                </button>
                            ) : (
                                <button
                                    type="submit"
                                    disabled={processing}
                                    className="inline-flex items-center justify-center gap-2 rounded-lg bg-primary px-5 py-2.5 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50 sm:w-auto w-full"
                                >
                                    {processing ? 'Updating...' : 'Update Listing'}
                                </button>
                            )}
                        </div>
                    </form>
                </div>
            </div>
        </AppLayout>
    );
}