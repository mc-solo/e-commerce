import AppLayout from '@/layouts/app-layout';
import { useForm, usePage } from '@inertiajs/react';
import { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import { NavItem } from '@/types';

// type Category = 'electronics' | 'fashion' | 'automotive' | 'houses' | 'home_appliances' | 'services' | 'jobs' | 'books' | 'others';

// const categories: Category[] = ['electronics', 'fashion', 'automotive', 'houses', 'home_appliances', 'services', 'jobs', 'books', 'others'];

export default function ProductCreateForm() {
    const { data, setData, post, processing, errors } = useForm({
        title: '',
        subcategory_id: '',
        brand: '',
        price: '',
        description: '',
        images: [] as File[],
        condition: 'used',
        location: '',
    });

    const [currentStep, setCurrentStep] = useState(1);
    const [previews, setPreviews] = useState<string[]>([]);
    const { props } = usePage<{ categories: NavItem[] }>();
    const categories = useMemo(() => props.categories, [props.categories]);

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
        if (currentStep < 3) return;
        post(route('products.store'));
    };

    const nextStep = () => setCurrentStep(prev => Math.min(prev + 1, 3));
    const prevStep = () => setCurrentStep(prev => Math.max(prev - 1, 1));

    return (
        <AppLayout>
            <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
                <div className="rounded-lg bg-background p-8 shadow-lg">
                    <h2 className="mb-8 text-3xl font-bold text-foreground">Post Your Item</h2>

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

                    <form onSubmit={handleSubmit} encType='multipart/form-data' className="space-y-8">
                        {/* Step 1: Basic Information */}
                        {currentStep === 1 && (
                            <div className="space-y-6">
                                <h3 className="text-xl font-semibold text-foreground">Item Details</h3>
                                <div className="grid grid-cols-1 gap-6">
                                    <div className="space-y-2">
                                        <label className="text-sm font-medium text-foreground">Item Name</label>
                                        <input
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
                                                value={data.subcategory_id}
                                                onChange={(e) => setData('subcategory_id', e.target.value)}
                                                className="w-full rounded-lg border bg-card px-4 py-3 text-foreground focus:border-primary focus:ring-2 focus:ring-primary"
                                                required
                                            >
                                                <option value="">Select a category</option>
                                                {categories.map((category) => (
                                                    <option key={category.name} value={category.id}>
                                                        {category.name.charAt(0).toUpperCase() + category.name.slice(1)}
                                                    </option>
                                                ))}
                                            </select>
                                            {errors.subcategory_id && <p className="text-sm text-destructive">{errors.subcategory_id}</p>}
                                        </div>

                                        <div className="space-y-2">
                                            <label className="text-sm font-medium text-foreground">Brand</label>
                                            <input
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
                                                onChange={(e) => setData('condition', e.target.value)}
                                                className="w-full rounded-lg border bg-card px-4 py-3 text-foreground focus:border-primary focus:ring-2 focus:ring-primary"
                                            >
                                                <option value="new">New</option>
                                                <option value="used">Used</option>
                                                <option value="refurbished">Refurbished</option>
                                            </select>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        )}

                        {/* Step 2: Images */}
                        {currentStep === 2 && (
                            <div className="space-y-6">
                                <h3 className="text-xl font-semibold text-foreground">Upload Photos</h3>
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
                                                {10 - data.images.length} slots remaining (max 2MB each)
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
                                                    className="absolute top-1 right-1 bg-destructive/80 text-background rounded-full p-1 hover:bg-destructive transition-colors"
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
                                    {processing ? 'Posting...' : 'Submit Listing'}
                                </button>
                            )}
                        </div>
                    </form>
                </div>
            </div>
        </AppLayout>
    );
}