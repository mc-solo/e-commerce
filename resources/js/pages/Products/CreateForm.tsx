import AppLayout from '@/layouts/app-layout';
import { useForm, usePage } from '@inertiajs/react';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import { useMemo, useState } from 'react';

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
    const [selectedCategory, setSelectedCategory] = useState('');
    const { props } = usePage<{ categories: { id: number | string; name: string; subcategories: { id: number | string; name: string }[] }[] }>();
    const categories = useMemo(() => props.categories ?? [], [props.categories]);

    // get subcategories for the selected category
    const subcategories = useMemo(() => {
        if (!selectedCategory) return [];
        const cat = categories.find((c) => String(c.id) === String(selectedCategory));
        return cat && Array.isArray(cat.subcategories) ? cat.subcategories : [];
    }, [categories, selectedCategory]);

    const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const files = Array.from(e.target.files || []);
        if (data.images.length + files.length > 10) return;
        setData('images', [...data.images, ...files]);

        const newPreviews = files.map((file) => URL.createObjectURL(file));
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

    const nextStep = () => setCurrentStep((prev) => Math.min(prev + 1, 3));
    const prevStep = () => setCurrentStep((prev) => Math.max(prev - 1, 1));

    return (
        <AppLayout>
            <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
                <div className="bg-background rounded-lg p-8 shadow-lg">
                    <h2 className="text-foreground mb-8 text-3xl font-bold">Post Your Item</h2>

                    {/* Step Indicator */}
                    <div className="mb-8 flex items-center justify-center">
                        {[1, 2, 3].map((step) => (
                            <div key={step} className="flex items-center">
                                <div
                                    className={`flex h-8 w-8 items-center justify-center rounded-full ${currentStep >= step ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground'}`}
                                >
                                    {step}
                                </div>
                                {step < 3 && <div className={`h-1 w-16 ${currentStep > step ? 'bg-primary' : 'bg-muted'}`} />}
                            </div>
                        ))}
                    </div>

                    <form onSubmit={handleSubmit} encType="multipart/form-data" className="space-y-8">
                        {/* Step 1: Basic Information */}
                        {currentStep === 1 && (
                            <div className="space-y-6">
                                <h3 className="text-foreground text-xl font-semibold">Item Details</h3>
                                <div className="grid grid-cols-1 gap-6">
                                    <div className="space-y-2">
                                        <label className="text-foreground text-sm font-medium">Item Name</label>
                                        <input
                                            value={data.title}
                                            onChange={(e) => setData('title', e.target.value)}
                                            className="bg-card text-foreground focus:border-primary focus:ring-primary w-full rounded-lg border px-4 py-3 focus:ring-2"
                                            required
                                        />
                                        {errors.title && <p className="text-destructive text-sm">{errors.title}</p>}
                                    </div>

                                    <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
                                        <div className="space-y-2">
                                            <label className="text-foreground text-sm font-medium">Category</label>
                                            <select
                                                value={selectedCategory}
                                                onChange={(e) => {
                                                    setSelectedCategory(e.target.value);
                                                    setData('subcategory_id', '');
                                                }}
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
                                            {errors.subcategory_id && <p className="text-destructive text-sm">{errors.subcategory_id}</p>}
                                        </div>
                                        <div className="space-y-2">
                                            <label className="text-foreground text-sm font-medium">Sub-category</label>
                                            <select
                                                value={data.subcategory_id}
                                                onChange={(e) => setData('subcategory_id', e.target.value)}
                                                className="bg-card text-foreground focus:border-primary focus:ring-primary w-full rounded-lg border px-4 py-3 focus:ring-2"
                                                required
                                                disabled={!selectedCategory}
                                            >
                                                <option value="">{selectedCategory ? 'Select a sub-category' : 'Select a category first'}</option>
                                                {subcategories.map((sub) => (
                                                    <option key={sub.id} value={sub.id}>
                                                        {sub.name.charAt(0).toUpperCase() + sub.name.slice(1)}
                                                    </option>
                                                ))}
                                            </select>
                                            {errors.subcategory_id && <p className="text-destructive text-sm">{errors.subcategory_id}</p>}
                                        </div>

                                        <div className="space-y-2">
                                            <label className="text-foreground text-sm font-medium">Brand</label>
                                            <input
                                                value={data.brand}
                                                onChange={(e) => setData('brand', e.target.value)}
                                                className="bg-card text-foreground focus:border-primary focus:ring-primary w-full rounded-lg border px-4 py-3 focus:ring-2"
                                                required
                                            />
                                            {errors.brand && <p className="text-destructive text-sm">{errors.brand}</p>}
                                        </div>

                                        <div className="space-y-2">
                                            <label className="text-foreground text-sm font-medium">Price ($)</label>
                                            <input
                                                type="number"
                                                value={data.price}
                                                onChange={(e) => setData('price', e.target.value)}
                                                className="bg-card text-foreground focus:border-primary focus:ring-primary w-full rounded-lg border px-4 py-3 focus:ring-2"
                                                required
                                            />
                                            {errors.price && <p className="text-destructive text-sm">{errors.price}</p>}
                                        </div>

                                        {/* <div className="space-y-2">
                                            <label className="text-foreground text-sm font-medium">Condition</label>
                                            <select
                                                value={data.condition}
                                                onChange={(e) => setData('condition', e.target.value)}
                                                className="bg-card text-foreground focus:border-primary focus:ring-primary w-full rounded-lg border px-4 py-3 focus:ring-2"
                                            >
                                                <option value="new">New</option>
                                                <option value="used">Used</option>
                                                <option value="refurbished">Refurbished</option>
                                            </select>
                                        </div> */}
                                    </div>
                                </div>
                            </div>
                        )}

                        {/* Step 2: Images */}
                        {currentStep === 2 && (
                            <div className="space-y-6">
                                <h3 className="text-foreground text-xl font-semibold">Upload Photos</h3>
                                <div className="space-y-4">
                                    <div className="bg-muted/50 relative rounded-xl border-2 border-dashed p-8 text-center">
                                        <input
                                            type="file"
                                            multiple
                                            onChange={handleImageChange}
                                            accept="image/*"
                                            className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
                                            disabled={data.images.length >= 10}
                                        />
                                        <div className="space-y-2">
                                            <div className="text-2xl">📷</div>
                                            <p className="text-foreground font-medium">Click to upload or drag and drop</p>
                                            <p className="text-muted-foreground text-sm">{10 - data.images.length} slots remaining (max 2MB each)</p>
                                        </div>
                                    </div>
                                    {errors.images && <p className="text-destructive text-sm">{errors.images}</p>}

                                    <div className="grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-4">
                                        {previews.map((preview, index) => (
                                            <div key={index} className="group relative aspect-square overflow-hidden rounded-lg shadow-sm">
                                                <img src={preview} alt={`Preview ${index + 1}`} className="h-full w-full object-cover" />
                                                <button
                                                    type="button"
                                                    onClick={() => removeImage(index)}
                                                    className="bg-destructive/80 text-background hover:bg-destructive absolute top-1 right-1 rounded-full p-1 transition-colors"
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
                                <h3 className="text-foreground text-xl font-semibold">Final Details</h3>
                                <div className="grid grid-cols-1 gap-6">
                                    <div className="space-y-2">
                                        <label className="text-foreground text-sm font-medium">Location</label>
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
                                </div>
                            </div>
                        )}

                        {/* Navigation Controls */}
                        <div className="flex flex-col-reverse justify-between gap-4 sm:flex-row">
                            <button
                                type="button"
                                onClick={prevStep}
                                disabled={currentStep === 1}
                                className="text-primary hover:bg-accent inline-flex w-full items-center justify-center gap-2 rounded-lg px-5 py-2.5 text-sm font-medium disabled:opacity-50 sm:w-auto"
                            >
                                <ChevronLeft className="h-4 w-4" />
                                Previous
                            </button>

                            {currentStep < 3 ? (
                                <button
                                    type="button"
                                    onClick={nextStep}
                                    className="bg-primary text-primary-foreground hover:bg-primary/90 inline-flex w-full items-center justify-center gap-2 rounded-lg px-5 py-2.5 text-sm font-medium sm:w-auto"
                                >
                                    Next
                                    <ChevronRight className="h-4 w-4" />
                                </button>
                            ) : (
                                <button
                                    type="submit"
                                    disabled={processing}
                                    className="bg-primary text-primary-foreground hover:bg-primary/90 inline-flex w-full items-center justify-center gap-2 rounded-lg px-5 py-2.5 text-sm font-medium disabled:opacity-50 sm:w-auto"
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
