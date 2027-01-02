import { useConfirmDialog } from '@/components/confirm-dialog';
import { compressPhoto, fileFromDataUrl, formatKb, MAX_PHOTOS } from '@/lib/compress-image';
import {
    FIELD_STEP,
    POST_MESSAGES,
    STEP_FIELDS,
    validateCompressedPhoto,
    validatePhotoFile,
    validatePost,
    type PostErrors,
    type PostField,
    type PostValidationInput,
} from '@/lib/post-validation';
import { Link, router, usePage } from '@inertiajs/react';
import {
    ArrowLeft,
    ArrowRight,
    Camera,
    Check,
    ChevronLeft,
    ChevronRight,
    ImagePlus,
    Loader2,
    MapPin,
    Pencil,
    Star,
    Trash2,
    X,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';

export interface PostCategory {
    id: number;
    name: string;
    // Issue #97: false for Fashion & Beauty, Furniture &
    // Appliances, Services, Jobs, Books and Others. Those
    // post with category only, no subcategory field.
    has_subcategories?: boolean;
    subcategories: { id: number; name: string }[];
}

export interface ExistingPhoto {
    id: number;
    url: string | null;
}

interface Photo {
    key: string;
    url: string;
    file?: File;
    existingId?: number;
    sizeKb?: number;
    originalKb?: number;
    dataUrl?: string | null;
    name?: string;
}

export interface PostInitial {
    title: string;
    categoryId: string;
    subcategoryId: string;
    brand: string;
    price: string;
    description: string;
    location: string;
    fuelType: string;
}

interface Props {
    mode: 'create' | 'edit';
    cities: string[];
    canPost: boolean;
    initial?: PostInitial;
    existingPhotos?: ExistingPhoto[];
    productId?: number;
}

// Issue #88: Location first, then Photos, Details, Price, Review.
const STEPS = ['Location', 'Photos', 'Details', 'Price', 'Review'];
const DRAFT_KEY = 'etcom-post-draft-v1';

const emptyInitial: PostInitial = {
    title: '',
    categoryId: '',
    subcategoryId: '',
    brand: '',
    price: '',
    description: '',
    location: '',
    fuelType: '',
};

const cap = (s: string) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : s);
const formatPrice = (v: string) => {
    const n = Number(v);
    return Number.isFinite(n) && v !== '' ? `ETB ${n.toLocaleString('en-US')}` : 'ETB 0';
};

export default function PostFlow({ mode, cities, canPost, initial, existingPhotos = [], productId }: Props) {
    const { props } = usePage<{ categories: PostCategory[] }>();
    const categories = useMemo(() => props.categories ?? [], [props.categories]);

    const [step, setStep] = useState(1);
    const [fields, setFields] = useState<PostInitial>(initial ?? emptyInitial);
    const [photos, setPhotos] = useState<Photo[]>(() =>
        existingPhotos.map((p) => ({ key: `existing-${p.id}`, url: p.url ?? '', existingId: p.id })),
    );
    const [removedIds, setRemovedIds] = useState<number[]>([]);
    const [busy, setBusy] = useState(false);
    const [processing, setProcessing] = useState(false);
    const [progress, setProgress] = useState<number | null>(null);
    const [notice, setNotice] = useState<string | null>(null);
    const [errors, setErrors] = useState<PostErrors>({});
    const [showSummary, setShowSummary] = useState(false);
    const summaryRef = useRef<HTMLDivElement>(null);
    const pendingFocusRef = useRef<PostField | null>(null);
    const [draftRestored, setDraftRestored] = useState(false);
    const [dragKey, setDragKey] = useState<string | null>(null);
    const { confirm } = useConfirmDialog();
    const fileRef = useRef<HTMLInputElement>(null);
    const cameraRef = useRef<HTMLInputElement>(null);
    const restoredRef = useRef(false);

    const validationInput = (f: PostInitial, photoCount: number): PostValidationInput => {
        const category = categories.find((c) => String(c.id) === f.categoryId);
        return {
            location: f.location,
            photoCount,
            title: f.title,
            categoryId: f.categoryId,
            subcategoryId: f.subcategoryId,
            categoryName: category?.name ?? null,
            categoryHasSubcategories: category ? (category.has_subcategories ?? category.subcategories.length > 0) : undefined,
            subcategoryName: category?.subcategories.find((sub) => String(sub.id) === f.subcategoryId)?.name ?? null,
            brand: f.brand,
            description: f.description,
            price: f.price,
            fuelType: f.fuelType,
        };
    };

    // Re-check the given fields against the next values and merge
    // into the visible errors, so an error clears as soon as its
    // field is filled in correctly and untouched fields stay quiet.
    const revalidate = (nextFields: PostInitial, photoCount: number, check: PostField[]) => {
        if (!check.length) return;
        const found = validatePost(validationInput(nextFields, photoCount), check);
        setErrors((prev) => {
            const next = { ...prev };
            for (const field of check) {
                if (found[field]) next[field] = found[field];
                else delete next[field];
            }
            return next;
        });
    };

    const updateFields = (patch: Partial<PostInitial>, check: PostField[] = []) => {
        const next = { ...fields, ...patch };
        setFields(next);
        // On change, only fields already showing an error are
        // re-checked; blur and Continue check every field.
        revalidate(next, photos.length, check.filter((f) => errors[f]));
    };

    const set = <K extends keyof PostInitial>(key: K, value: PostInitial[K], check: PostField[] = []) =>
        updateFields({ [key]: value } as Partial<PostInitial>, check);

    const validateOnBlur = (field: PostField) => revalidate(fields, photos.length, [field]);

    const focusField = (field: PostField) => {
        const el = document.getElementById(`post-${field}`);
        if (!el) return;
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
        el.focus({ preventScroll: true });
    };

    // After jumping to the step that holds the first error, focus it.
    useEffect(() => {
        if (pendingFocusRef.current) {
            const field = pendingFocusRef.current;
            pendingFocusRef.current = null;
            requestAnimationFrame(() => focusField(field));
        }
    }, [step]);

    const subcategories = useMemo(
        () => categories.find((c) => String(c.id) === fields.categoryId)?.subcategories ?? [],
        [categories, fields.categoryId],
    );
    const selectedCategory = categories.find((c) => String(c.id) === fields.categoryId);
    const categoryName = selectedCategory?.name;
    // Only Electronics, Automotives and Houses ask for a
    // subcategory (issue #97), and there it is required.
    const needsSubcategory = !!selectedCategory && (selectedCategory.has_subcategories ?? subcategories.length > 0);
    const subcategoryName = needsSubcategory
        ? subcategories.find((s) => String(s.id) === fields.subcategoryId)?.name
        : undefined;
    const totalKb = photos.reduce((sum, p) => sum + (p.file?.size ?? 0), 0);

    // Restore draft once (create only). Photos come back from
    // compressed data URLs when they fit in local storage.
    useEffect(() => {
        if (mode !== 'create' || restoredRef.current) return;
        restoredRef.current = true;
        try {
            const raw = localStorage.getItem(DRAFT_KEY);
            if (!raw) return;
            const draft = JSON.parse(raw);
            if (!draft.fields) return;
            const meaningful =
                draft.fields.title ||
                draft.fields.price ||
                draft.fields.categoryId ||
                (draft.fields.location && draft.fields.location !== emptyInitial.location) ||
                (draft.photos?.length ?? 0) > 0;
            if (!meaningful) return;
            const draftFields = { ...draft.fields };
            // Removed fields from older drafts never come back.
            delete draftFields.condition;
            delete draftFields.negotiable;
            delete draftFields.tenure;
            setFields({ ...emptyInitial, ...draftFields });
            const oldStepMap: Record<number, number> = { 1: 2, 2: 3, 3: 4, 4: 5 };
            const restoredStep = draft.v === 2 ? (draft.step ?? 1) : (oldStepMap[draft.step ?? 1] ?? 1);
            setStep(Math.min(5, Math.max(1, restoredStep)));
            const saved: { dataUrl: string; name: string; sizeKb: number }[] = draft.photos ?? [];
            Promise.all(
                saved.map(async (p, i) => ({
                    key: `draft-${i}-${p.name}`,
                    url: p.dataUrl,
                    file: await fileFromDataUrl(p.dataUrl, p.name),
                    sizeKb: p.sizeKb,
                    dataUrl: p.dataUrl,
                    name: p.name,
                })),
            ).then((restored) => {
                if (restored.length) setPhotos(restored);
                setDraftRestored(true);
            });
            if (!saved.length) setDraftRestored(true);
        } catch {
            // corrupted draft, start clean
        }
    }, [mode]);

    // Autosave draft (create only).
    useEffect(() => {
        if (mode !== 'create' || processing) return;
        const timer = setTimeout(() => {
            try {
                localStorage.setItem(
                    DRAFT_KEY,
                    JSON.stringify({
                        v: 2,
                        fields,
                        step,
                        photos: photos
                            .filter((p) => p.dataUrl)
                            .map((p) => ({ dataUrl: p.dataUrl, name: p.name ?? p.file?.name ?? 'photo.webp', sizeKb: p.sizeKb })),
                    }),
                );
            } catch {
                // storage full, fields still in memory
            }
        }, 400);
        return () => clearTimeout(timer);
    }, [mode, fields, step, photos, processing]);

    const discardDraft = async () => {
        const ok = await confirm({
            title: 'Discard this draft?',
            message: 'The photos and details you saved on this device will be cleared.',
            confirmLabel: 'Discard draft',
            destructive: true,
            icon: Trash2,
        });
        if (!ok) return;
        localStorage.removeItem(DRAFT_KEY);
        setFields(emptyInitial);
        setPhotos([]);
        setErrors({});
        setShowSummary(false);
        setStep(1);
        setDraftRestored(false);
    };

    const addFiles = async (list: FileList | File[]) => {
        const files = Array.from(list);
        if (!files.length) return;
        const room = MAX_PHOTOS - photos.length;
        if (room <= 0) {
            setErrors((prev) => ({ ...prev, images: POST_MESSAGES.imagesMax }));
            return;
        }
        setBusy(true);
        setNotice(files.length > room ? `Only ${room} more photo${room === 1 ? '' : 's'} fit, the rest were skipped.` : null);
        const added: Photo[] = [];
        let photoError: string | null = files.length > room ? POST_MESSAGES.imagesMax : null;
        for (const file of files.slice(0, room)) {
            // Type and size are checked before any upload work.
            const invalid = validatePhotoFile(file);
            if (invalid) {
                photoError = invalid;
                continue;
            }
            try {
                const c = await compressPhoto(file);
                const tooBig = validateCompressedPhoto(c.file);
                if (tooBig) {
                    photoError = tooBig;
                    continue;
                }
                added.push({
                    key: `${Date.now()}-${file.name}-${added.length}`,
                    url: c.url,
                    file: c.file,
                    sizeKb: c.sizeKb,
                    originalKb: c.originalKb,
                    dataUrl: c.dataUrl,
                    name: c.file.name,
                });
            } catch (e) {
                photoError = e instanceof Error ? e.message : 'That photo could not be added.';
            }
        }
        const nextCount = photos.length + added.length;
        setPhotos((p) => [...p, ...added]);
        setErrors((prev) => {
            const next = { ...prev };
            if (photoError) next.images = photoError;
            else if (nextCount >= 1) delete next.images;
            return next;
        });
        setBusy(false);
    };

    const removePhoto = (key: string) => {
        const target = photos.find((x) => x.key === key);
        if (target?.existingId) setRemovedIds((r) => [...r, target.existingId!]);
        const next = photos.filter((x) => x.key !== key);
        setPhotos(next);
        revalidate(fields, next.length, ['images']);
    };

    const move = (index: number, dir: -1 | 1) => {
        setPhotos((p) => {
            const next = [...p];
            const to = index + dir;
            if (to < 0 || to >= next.length) return p;
            [next[index], next[to]] = [next[to], next[index]];
            return next;
        });
    };

    const makeCover = (index: number) =>
        setPhotos((p) => [p[index], ...p.filter((_, i) => i !== index)]);

    // Fuel type is only for cars. Bikes and spare parts post
    // without it. Brand is only for Electronics.
    const needsFuel = categoryName === 'Automotives' && subcategoryName === 'Cars';
    const isElectronics = categoryName === 'Electronics';

    const errorsForStep = (s: number): PostErrors =>
        validatePost(validationInput(fields, photos.length), STEP_FIELDS[s]);

    // Continue never blocks silently: every missed required
    // field on the step is shown under its field at once, and
    // focus goes to the first one. Entered data stays put.
    const goNext = () => {
        const found = errorsForStep(step);
        revalidate(fields, photos.length, STEP_FIELDS[step]);
        const first = STEP_FIELDS[step].find((f) => found[f]);
        if (first) {
            requestAnimationFrame(() => focusField(first));
            return;
        }
        setStep((s) => Math.min(5, s + 1));
    };

    const goToStep = (target: number) => {
        if (target <= step) {
            setStep(target);
            return;
        }
        for (let s = step; s < target; s++) {
            const found = errorsForStep(s);
            const first = STEP_FIELDS[s].find((f) => found[f]);
            if (first) {
                revalidate(fields, photos.length, STEP_FIELDS[s]);
                pendingFocusRef.current = first;
                setStep(s);
                return;
            }
        }
        setStep(target);
    };

    const publish = () => {
        if (processing) return;
        // Every missed required field is shown at once in the
        // summary and under its field; nothing is sent.
        const found = validatePost(validationInput(fields, photos.length));
        if (Object.keys(found).length) {
            setErrors(found);
            setShowSummary(true);
            requestAnimationFrame(() => {
                summaryRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
                summaryRef.current?.focus({ preventScroll: true });
            });
            return;
        }
        setShowSummary(false);
        const data = new FormData();
        data.append('title', fields.title.trim());
        data.append('category_id', fields.categoryId);
        // Category-only categories never send a subcategory;
        // the server rejects one for them (issue #97).
        if (needsSubcategory && fields.subcategoryId) data.append('subcategory_id', fields.subcategoryId);
        if (isElectronics) data.append('brand', fields.brand.trim());
        data.append('price', fields.price);
        data.append('description', fields.description.trim());
        data.append('location', fields.location);
        if (needsFuel && fields.fuelType) data.append('fuel_type', fields.fuelType);

        const newPhotos = photos.filter((p) => p.file);
        newPhotos.forEach((p) => data.append('images[]', p.file!));
        if (mode === 'create') data.append('cover_index', '0');

        if (mode === 'edit') {
            data.append('_method', 'PUT');
            removedIds.forEach((id) => data.append('removed_images[]', String(id)));
            photos.forEach((p) => {
                data.append(
                    'image_order[]',
                    p.existingId ? `existing:${p.existingId}` : `new:${newPhotos.indexOf(p)}`,
                );
            });
        }

        setProcessing(true);
        setProgress(0);
        setErrors({});
        router.post(mode === 'create' ? route('products.store') : route('products.update', productId), data, {
            forceFormData: true,
            preserveScroll: true,
            onProgress: (e) => setProgress(e?.percentage ?? null),
            onSuccess: () => {
                if (mode === 'create') localStorage.removeItem(DRAFT_KEY);
            },
            onError: (errs) => {
                // Server field errors land under the same fields,
                // no generic toast. Data and photos stay as entered.
                const mapped: PostErrors = {};
                for (const [key, message] of Object.entries(errs as Record<string, string>)) {
                    const field = (key.startsWith('images') ? 'images' : key) as PostField;
                    if (field in FIELD_STEP && !mapped[field]) mapped[field] = message;
                }
                setErrors(mapped);
                const first = (Object.keys(mapped) as PostField[]).sort((a, b) => FIELD_STEP[a] - FIELD_STEP[b])[0];
                if (first) {
                    pendingFocusRef.current = first;
                    setStep(FIELD_STEP[first]);
                }
            },
            onFinish: () => {
                setProcessing(false);
                setProgress(null);
            },
        });
    };

    const inputCls =
        'bg-card text-foreground focus:border-primary focus:ring-primary/30 w-full rounded-xl border px-4 py-3 text-base outline-none focus:ring-2';
    // Missed fields are highlighted in brand crimson #D90429;
    // the message uses the existing InputError red-400 so small
    // text stays readable on AMOLED black.
    const errorCls = 'border-brand ring-brand/40 ring-2';
    const fieldError = (field: PostField) =>
        errors[field] ? (
            <span id={`post-${field}-error`} role="alert" className="mt-1.5 block text-sm font-medium text-red-400">
                {errors[field]}
            </span>
        ) : null;
    const chipCls = (active: boolean) =>
        `rounded-full border px-4 py-2 text-sm font-medium transition ${
            active ? 'bg-brand text-white border-brand' : 'bg-card hover:bg-accent'
        }`;

    return (
        <div className="mx-auto w-full max-w-3xl px-4 pt-6 pb-32 sm:px-6">
            <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
                {mode === 'create' ? 'Post an item' : 'Edit listing'}
            </h1>
            <p className="text-muted-foreground mt-1 text-sm">
                Step {step} of 5, {STEPS[step - 1]}
                {mode === 'create' ? '. Draft saves on this device as you go.' : '.'}
            </p>

            {/* Progress */}
            <div className="mt-5 flex gap-1.5" aria-label={`Step ${step} of 5`}>
                {STEPS.map((label, i) => (
                    <button
                        key={label}
                        type="button"
                        disabled={processing}
                        onClick={() => goToStep(i + 1)}
                        className="group flex-1 text-left"
                    >
                        <span className={`block h-1.5 rounded-full transition ${i + 1 <= step ? 'bg-brand' : 'bg-muted'}`} />
                        <span className={`mt-1.5 hidden text-xs sm:block ${i + 1 === step ? 'font-semibold' : 'text-muted-foreground'}`}>
                            {label}
                        </span>
                    </button>
                ))}
            </div>

            {draftRestored && mode === 'create' && (
                <div className="bg-muted/60 mt-5 flex items-center justify-between gap-3 rounded-xl px-4 py-3 text-sm">
                    <span>Draft restored from this device.</span>
                    <button type="button" onClick={() => void discardDraft()} className="font-semibold underline underline-offset-2">
                        Start over
                    </button>
                </div>
            )}
            {notice && (
                <div className="mt-5 flex items-start justify-between gap-3 rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-900 dark:bg-amber-950 dark:text-amber-100">
                    <span>{notice}</span>
                    <button type="button" onClick={() => setNotice(null)} aria-label="Dismiss">
                        <X className="h-4 w-4" />
                    </button>
                </div>
            )}

            {/* Step 1: Location */}
            {step === 1 && (
                <section className="mt-8">
                    <h2 className="text-xl font-semibold">Where is the item?</h2>
                    <p className="text-muted-foreground mt-1 text-sm">
                        Pick the city where buyers will meet you. This helps nearby buyers find your listing first.
                    </p>
                    <label className="mt-5 block">
                        <span className="text-sm font-medium">Location</span>
                        <span className="relative mt-2 block">
                            <MapPin className="text-muted-foreground pointer-events-none absolute top-1/2 left-4 h-5 w-5 -translate-y-1/2" />
                            <select
                                id="post-location"
                                value={fields.location}
                                onChange={(e) => set('location', e.target.value, ['location'])}
                                onBlur={() => validateOnBlur('location')}
                                aria-invalid={Boolean(errors.location)}
                                aria-describedby={errors.location ? 'post-location-error' : undefined}
                                className={`${inputCls} pl-12 ${errors.location ? errorCls : ''}`}
                            >
                                <option value="">Choose a city</option>
                                {cities.map((city) => (
                                    <option key={city} value={city}>
                                        {city}
                                    </option>
                                ))}
                            </select>
                        </span>
                        {fieldError('location')}
                    </label>
                </section>
            )}

            {/* Step 2: Photos */}
            {step === 2 && (
                <section className="mt-8">
                    <h2 className="text-xl font-semibold">Add photos</h2>
                    <p className="text-muted-foreground mt-1 text-sm">
                        Clear photos sell faster. Tap a photo to make it the cover. Up to {MAX_PHOTOS}, at least 3 works best. Ads stay posted for 30 days.
                        Photos are compressed on your device before upload, so they use less data.
                    </p>

                    <input
                        ref={fileRef}
                        type="file"
                        accept="image/*"
                        multiple
                        className="hidden"
                        onChange={(e) => {
                            if (e.target.files) addFiles(e.target.files);
                            e.target.value = '';
                        }}
                    />

                    <input
                        ref={cameraRef}
                        type="file"
                        accept="image/*"
                        capture="environment"
                        className="hidden"
                        onChange={(e) => {
                            if (e.target.files) addFiles(e.target.files);
                            e.target.value = '';
                        }}
                    />
                    <div className="mt-4 flex gap-2">
                        <button type="button" onClick={() => fileRef.current?.click()} className="border-border inline-flex min-h-11 items-center gap-2 rounded-full border px-5 text-sm font-medium">
                            <ImagePlus className="h-4 w-4" /> Choose from gallery
                        </button>
                        <button type="button" onClick={() => cameraRef.current?.click()} className="border-border inline-flex min-h-11 items-center gap-2 rounded-full border px-5 text-sm font-medium">
                            <Camera className="h-4 w-4" /> Take photo
                        </button>
                    </div>

                    {photos.length === 0 ? (
                        <button
                            id="post-images"
                            type="button"
                            onClick={() => fileRef.current?.click()}
                            onDragOver={(e) => e.preventDefault()}
                            onDrop={(e) => {
                                e.preventDefault();
                                addFiles(e.dataTransfer.files);
                            }}
                            aria-invalid={Boolean(errors.images)}
                            aria-describedby={errors.images ? 'post-images-error' : undefined}
                            className={`hover:bg-accent/50 mt-6 flex w-full flex-col items-center gap-3 rounded-3xl border-2 border-dashed px-6 py-16 text-center transition ${errors.images ? 'border-brand' : 'border-border'}`}
                        >
                            <span className="bg-muted flex h-16 w-16 items-center justify-center rounded-full">
                                <Camera className="h-7 w-7" />
                            </span>
                            <span className="text-lg font-semibold">Add photos</span>
                            <span className="text-muted-foreground text-sm">Tap to pick from your gallery, or drop photos here</span>
                        </button>
                    ) : (
                        <div id="post-images" tabIndex={-1} className="mt-6 grid grid-cols-2 gap-3 outline-none sm:grid-cols-3">
                            {photos.map((photo, i) => (
                                <div
                                    key={photo.key}
                                    draggable
                                    onDragStart={() => setDragKey(photo.key)}
                                    onDragOver={(e) => e.preventDefault()}
                                    onDrop={(e) => {
                                        e.preventDefault();
                                        if (!dragKey || dragKey === photo.key) return;
                                        setPhotos((p) => {
                                            const from = p.findIndex((x) => x.key === dragKey);
                                            const to = p.findIndex((x) => x.key === photo.key);
                                            const next = [...p];
                                            const [moved] = next.splice(from, 1);
                                            next.splice(to, 0, moved);
                                            return next;
                                        });
                                        setDragKey(null);
                                    }}
                                    className="group bg-muted relative aspect-square overflow-hidden rounded-2xl"
                                >
                                    <button
                                        type="button"
                                        onClick={() => makeCover(i)}
                                        aria-label={i === 0 ? 'Cover photo' : `Make photo ${i + 1} the cover`}
                                        aria-pressed={i === 0}
                                        className="block h-full w-full cursor-pointer"
                                    >
                                        <img src={photo.url} alt={`Photo ${i + 1}`} className="h-full w-full object-cover" />
                                    </button>
                                    {i === 0 && (
                                        <span className="bg-brand text-white absolute top-2 left-2 rounded-full px-2.5 py-1 text-xs font-semibold">
                                            Cover
                                        </span>
                                    )}
                                    <button
                                        type="button"
                                        onClick={() => removePhoto(photo.key)}
                                        aria-label={`Remove photo ${i + 1}`}
                                        className="absolute top-2 right-2 flex h-8 w-8 items-center justify-center rounded-full bg-black/70 text-white transition hover:bg-black"
                                    >
                                        <Trash2 className="h-4 w-4" />
                                    </button>
                                    <div className="absolute right-0 bottom-0 left-0 flex items-center justify-between bg-gradient-to-t from-black/70 to-transparent p-2 pt-6 text-white">
                                        <span className="text-xs font-medium">
                                            {photo.sizeKb ? formatKb(photo.sizeKb * 1024) : 'Saved'}
                                            {photo.originalKb && photo.sizeKb && photo.originalKb > photo.sizeKb * 1.5
                                                ? `, was ${formatKb(photo.originalKb * 1024)}`
                                                : ''}
                                        </span>
                                        <span className="flex gap-1">
                                            {i !== 0 && (
                                                <button
                                                    type="button"
                                                    onClick={() => makeCover(i)}
                                                    aria-label="Set as cover photo"
                                                    className="flex min-h-9 items-center gap-1 rounded-full bg-white/90 px-3 text-xs font-semibold text-black hover:bg-white"
                                                >
                                                    <Star className="h-3.5 w-3.5" /> Set as cover
                                                </button>
                                            )}
                                            <button
                                                type="button"
                                                onClick={() => move(i, -1)}
                                                disabled={i === 0}
                                                aria-label="Move photo left"
                                                className="flex h-7 w-7 items-center justify-center rounded-full bg-white/20 hover:bg-white/40 disabled:opacity-40"
                                            >
                                                <ChevronLeft className="h-4 w-4" />
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => move(i, 1)}
                                                disabled={i === photos.length - 1}
                                                aria-label="Move photo right"
                                                className="flex h-7 w-7 items-center justify-center rounded-full bg-white/20 hover:bg-white/40 disabled:opacity-40"
                                            >
                                                <ChevronRight className="h-4 w-4" />
                                            </button>
                                        </span>
                                    </div>
                                </div>
                            ))}
                            {photos.length < MAX_PHOTOS && (
                                <button
                                    type="button"
                                    onClick={() => fileRef.current?.click()}
                                    className="border-border hover:bg-accent/50 flex aspect-square flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed transition"
                                >
                                    {busy ? <Loader2 className="h-6 w-6 animate-spin" /> : <ImagePlus className="h-6 w-6" />}
                                    <span className="text-sm font-medium">{busy ? 'Compressing' : 'Add more'}</span>
                                    <span className="text-muted-foreground text-xs">
                                        {photos.length} of {MAX_PHOTOS}
                                    </span>
                                </button>
                            )}
                        </div>
                    )}

                    {photos.length > 0 && photos.length < 3 && (
                        <p className="text-muted-foreground mt-4 text-sm">
                            Tip: listings with 3 or more photos get more calls. Front, back, and one close-up is a good set.
                        </p>
                    )}
                    {totalKb > 0 && (
                        <p className="text-muted-foreground mt-2 text-sm">Upload size after compression: {formatKb(totalKb)}</p>
                    )}
                    {fieldError('images')}
                </section>
            )}

            {/* Step 3: Details */}
            {step === 3 && (
                <section className="mt-8 space-y-8">
                    <div>
                        <h2 className="text-xl font-semibold">What are you selling?</h2>
                        <label className="mt-5 block">
                            <span className="text-sm font-medium">Title</span>
                            <input
                                id="post-title"
                                value={fields.title}
                                onChange={(e) => set('title', e.target.value, ['title'])}
                                onBlur={() => validateOnBlur('title')}
                                placeholder="Samsung Galaxy A54 128GB"
                                maxLength={255}
                                aria-invalid={Boolean(errors.title)}
                                aria-describedby={errors.title ? 'post-title-error' : undefined}
                                className={`${inputCls} mt-2 ${errors.title ? errorCls : ''}`}
                            />
                            <span className="text-muted-foreground mt-1.5 block text-sm">
                                Brand plus item plus model works best. Buyers search those words.
                            </span>
                            {fieldError('title')}
                        </label>
                    </div>

                    <div>
                        <p className="text-sm font-medium">Category</p>
                        <div
                            id="post-category_id"
                            tabIndex={-1}
                            aria-invalid={Boolean(errors.category_id)}
                            className={`mt-3 flex flex-wrap gap-2 rounded-2xl outline-none ${errors.category_id ? 'ring-brand/40 p-2 ring-2' : ''}`}
                        >
                            {categories.map((c) => (
                                <button
                                    key={c.id}
                                    type="button"
                                    className={chipCls(fields.categoryId === String(c.id))}
                                    onClick={() =>
                                        updateFields(
                                            {
                                                categoryId: String(c.id),
                                                subcategoryId: '',
                                                fuelType: '',
                                                // Brand is Electronics only.
                                                brand: c.name === 'Electronics' ? fields.brand : '',
                                            },
                                            ['category_id', 'subcategory_id', 'brand', 'fuel_type'],
                                        )
                                    }
                                >
                                    {cap(c.name)}
                                </button>
                            ))}
                        </div>
                        {fields.categoryId && needsSubcategory && (
                            <>
                                <p className="mt-5 text-sm font-medium">Subcategory</p>
                                <div
                                    id="post-subcategory_id"
                                    tabIndex={-1}
                                    aria-invalid={Boolean(errors.subcategory_id)}
                                    className={`mt-3 flex flex-wrap gap-2 rounded-2xl outline-none ${errors.subcategory_id ? 'ring-brand/40 p-2 ring-2' : ''}`}
                                >
                                    {subcategories.map((s) => (
                                        <button
                                            key={s.id}
                                            type="button"
                                            className={chipCls(fields.subcategoryId === String(s.id))}
                                            onClick={() =>
                                                updateFields(
                                                    {
                                                        subcategoryId: String(s.id),
                                                        fuelType:
                                                            categoryName === 'Automotives' && s.name === 'Cars' ? fields.fuelType : '',
                                                    },
                                                    ['subcategory_id', 'fuel_type'],
                                                )
                                            }
                                        >
                                            {cap(s.name)}
                                        </button>
                                    ))}
                                </div>
                                {subcategories.length === 0 && (
                                    <p className="text-muted-foreground mt-2 text-sm">No subcategories here yet. Pick another category to post.</p>
                                )}
                                {subcategories.length > 0 && !fields.subcategoryId && !errors.subcategory_id && (
                                    <p className="text-destructive mt-2 text-sm">Choose a subcategory for this listing.</p>
                                )}
                            </>
                        )}
                        {fieldError('category_id')}
                        {fieldError('subcategory_id')}
                    </div>

                    {needsFuel && (
                        <div>
                            <p className="text-sm font-medium">Fuel type</p>
                            <div
                                id="post-fuel_type"
                                tabIndex={-1}
                                aria-invalid={Boolean(errors.fuel_type)}
                                className={`mt-3 flex flex-wrap gap-2 rounded-2xl outline-none ${errors.fuel_type ? 'ring-brand/40 p-2 ring-2' : ''}`}
                            >
                                {[['ev', 'EV'], ['petrol', 'Petrol'], ['diesel', 'Diesel'], ['hybrid', 'Hybrid']].map(([v, label]) => (
                                    <button key={v} type="button" className={chipCls(fields.fuelType === v)} onClick={() => set('fuelType', v, ['fuel_type'])}>{label}</button>
                                ))}
                            </div>
                            {fieldError('fuel_type')}
                        </div>
                    )}


                    {isElectronics && (
                        <label className="block">
                            <span className="text-sm font-medium">
                                Brand <span className="text-muted-foreground font-normal">(optional)</span>
                            </span>
                            <input
                                id="post-brand"
                                value={fields.brand}
                                onChange={(e) => set('brand', e.target.value, ['brand'])}
                                onBlur={() => validateOnBlur('brand')}
                                placeholder="Samsung"
                                maxLength={255}
                                aria-invalid={Boolean(errors.brand)}
                                aria-describedby={errors.brand ? 'post-brand-error' : undefined}
                                className={`${inputCls} mt-2 ${errors.brand ? errorCls : ''}`}
                            />
                            {fieldError('brand')}
                        </label>
                    )}

                    <label className="block">
                        <span className="text-sm font-medium">
                            Description <span className="text-muted-foreground font-normal">(optional)</span>
                        </span>
                        <textarea
                            id="post-description"
                            value={fields.description}
                            onChange={(e) => set('description', e.target.value, ['description'])}
                            onBlur={() => validateOnBlur('description')}
                            rows={6}
                            aria-invalid={Boolean(errors.description)}
                            aria-describedby={errors.description ? 'post-description-error' : undefined}
                            placeholder={'How long have you used it?\nAny defects or missing parts?\nWhat is included in the box?\nWhy are you selling?'}
                            className={`${inputCls} mt-2 resize-y ${errors.description ? errorCls : ''}`}
                        />
                        <span className="text-muted-foreground mt-1.5 block text-sm">
                            Honest details about defects build trust and reduce wasted calls. {fields.description.length}/5000
                        </span>
                        {fieldError('description')}
                    </label>
                </section>
            )}

            {/* Step 4: Price */}
            {step === 4 && (
                <section className="mt-8 space-y-8">
                    <div>
                        <h2 className="text-xl font-semibold">Price</h2>
                        <label className="mt-5 block">
                            <span className="text-sm font-medium">Price</span>
                            <span className="relative mt-2 block">
                                <span className="text-muted-foreground absolute top-1/2 left-4 -translate-y-1/2 text-lg font-semibold">ETB</span>
                                <input
                                    id="post-price"
                                    value={fields.price}
                                    onChange={(e) => set('price', e.target.value.replace(/,/g, ''), ['price'])}
                                    onBlur={() => validateOnBlur('price')}
                                    inputMode="decimal"
                                    placeholder="25,000"
                                    aria-invalid={Boolean(errors.price)}
                                    aria-describedby={errors.price ? 'post-price-error' : undefined}
                                    className={`${inputCls} py-4 pl-16 text-2xl font-bold ${errors.price ? errorCls : ''}`}
                                />
                            </span>
                            {fields.price && <span className="text-muted-foreground mt-1.5 block text-sm">{formatPrice(fields.price)}</span>}
                            {fieldError('price')}
                        </label>

                    </div>


                </section>
            )}

            {/* Step 5: Review */}
            {step === 5 && (
                <section className="mt-8">
                    <h2 className="text-xl font-semibold">Review your listing</h2>
                    <p className="text-muted-foreground mt-1 text-sm">This is how buyers will see it.</p>

                    {showSummary && Object.keys(errors).length > 0 && (
                        <div
                            ref={summaryRef}
                            tabIndex={-1}
                            role="alert"
                            className="border-brand mt-6 rounded-2xl border-2 px-4 py-4 outline-none"
                        >
                            <p className="font-semibold">Some required fields are missing</p>
                            <p className="text-muted-foreground mt-1 text-sm">
                                Fix each one below. Your entered details and photos are still saved.
                            </p>
                            <ul className="mt-3 space-y-2">
                                {(Object.entries(errors) as [PostField, string][]).map(([field, message]) => (
                                    <li key={field}>
                                        <button
                                            type="button"
                                            className="text-left text-sm font-medium text-red-400 underline-offset-2 hover:underline"
                                            onClick={() => {
                                                pendingFocusRef.current = field;
                                                setStep(FIELD_STEP[field]);
                                            }}
                                        >
                                            {message}
                                        </button>
                                    </li>
                                ))}
                            </ul>
                        </div>
                    )}

                    <div className="mt-6 grid gap-6 sm:grid-cols-[220px_1fr]">
                        {/* Card preview */}
                        <div className="border-border bg-card overflow-hidden rounded-2xl border shadow-sm">
                            <div className="bg-muted aspect-square">
                                {photos[0] && <img src={photos[0].url} alt="Cover" className="h-full w-full object-cover" />}
                            </div>
                            <div className="p-4">
                                <p className="text-lg font-bold">{formatPrice(fields.price)}</p>
                                <p className="mt-0.5 line-clamp-2 font-medium">{fields.title || 'Your title'}</p>
                                <p className="text-muted-foreground mt-1 flex items-center gap-1 text-sm">
                                    <MapPin className="h-3.5 w-3.5" /> {fields.location}
                                </p>
                            </div>
                        </div>

                        {/* Detail summary */}
                        <dl className="divide-border divide-y rounded-2xl border">
                            {[
                                ['Location', fields.location, 1],
                                ['Photos', `${photos.length} photo${photos.length === 1 ? '' : 's'}${totalKb ? `, ${formatKb(totalKb)} upload` : ''}`, 2],
                                ['Title', fields.title, 3],
                                [
                                    'Category',
                                    [categoryName && cap(categoryName), subcategoryName && cap(subcategoryName)].filter(Boolean).join(', '),
                                    3,
                                ],
                                ...(isElectronics && fields.brand ? [['Brand', fields.brand, 3] as [string, string, number]] : []),
                                ...(needsFuel && fields.fuelType ? [['Fuel type', cap(fields.fuelType), 3] as [string, string, number]] : []),
                                ['Price', formatPrice(fields.price), 4],
                                ...(fields.description ? [['Description', fields.description, 3] as [string, string, number]] : []),
                            ].map(([label, value, target]) => (
                                <div key={label as string} className="flex items-start justify-between gap-4 px-4 py-3">
                                    <div className="min-w-0">
                                        <dt className="text-muted-foreground text-xs tracking-wide uppercase">{label}</dt>
                                        <dd className="mt-0.5 font-medium break-words whitespace-pre-line">{value}</dd>
                                    </div>
                                    <button
                                        type="button"
                                        onClick={() => setStep(target as number)}
                                        className="text-muted-foreground hover:text-foreground flex shrink-0 items-center gap-1 text-sm font-medium"
                                    >
                                        <Pencil className="h-3.5 w-3.5" /> Edit
                                    </button>
                                </div>
                            ))}
                        </dl>
                    </div>

                    {mode === 'create' && !canPost && (
                        <div className="mt-6 rounded-2xl bg-amber-50 px-4 py-4 text-sm text-amber-900 dark:bg-amber-950 dark:text-amber-100">
                            <p className="font-semibold">One last thing before publishing</p>
                            <p className="mt-1">
                                Add your name and phone number so buyers can reach you. Your draft is saved on this device, so
                                you will come back to this exact step.
                            </p>
                            <Link href={route('profile.complete')} className="mt-3 inline-block font-semibold underline underline-offset-2">
                                Add name and phone
                            </Link>
                        </div>
                    )}

                    {processing && progress !== null && (
                        <div className="mt-6">
                            <div className="bg-muted h-2 overflow-hidden rounded-full">
                                <div className="bg-brand h-full rounded-full transition-all" style={{ width: `${progress}%` }} />
                            </div>
                            <p className="text-muted-foreground mt-2 text-sm">Uploading photos, {progress}%</p>
                        </div>
                    )}
                </section>
            )}

            {/* Sticky Back / Continue */}
            <div className="bg-background/90 border-border fixed right-0 bottom-0 left-0 z-40 border-t backdrop-blur">
                <div className="mx-auto flex w-full max-w-3xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
                    <button
                        type="button"
                        onClick={() => setStep((s) => Math.max(1, s - 1))}
                        disabled={step === 1 || processing}
                        className="hover:bg-accent inline-flex items-center gap-1.5 rounded-full px-5 py-3 font-medium transition disabled:opacity-40"
                    >
                        <ArrowLeft className="h-4 w-4" /> Back
                    </button>
                    {step < 5 ? (
                        <button
                            type="button"
                            onClick={goNext}
                            disabled={busy || processing}
                            className="bg-brand text-white hover:bg-brand-hover inline-flex items-center gap-1.5 rounded-full px-7 py-3 font-semibold transition disabled:opacity-40"
                        >
                            Continue <ArrowRight className="h-4 w-4" />
                        </button>
                    ) : (
                        <button
                            type="button"
                            onClick={publish}
                            disabled={processing}
                            className="bg-brand text-white hover:bg-brand-hover inline-flex items-center gap-2 rounded-full px-7 py-3 font-semibold transition disabled:opacity-40"
                        >
                            {processing ? (
                                <>
                                    <Loader2 className="h-4 w-4 animate-spin" /> Publishing
                                </>
                            ) : (
                                <>
                                    <Check className="h-4 w-4" /> {mode === 'create' ? 'Publish listing' : 'Save changes'}
                                </>
                            )}
                        </button>
                    )}
                </div>
            </div>
        </div>
    );
}
