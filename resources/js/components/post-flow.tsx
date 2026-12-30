import { useConfirmDialog } from '@/components/confirm-dialog';
import { compressPhoto, fileFromDataUrl, formatKb, MAX_PHOTOS } from '@/lib/compress-image';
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
    negotiable: boolean;
    description: string;
    location: string;
    tenure: string;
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
    negotiable: false,
    description: '',
    location: 'Addis Ababa',
    tenure: '',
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
    const [errors, setErrors] = useState<Record<string, string>>({});
    const [draftRestored, setDraftRestored] = useState(false);
    const [dragKey, setDragKey] = useState<string | null>(null);
    const { confirm } = useConfirmDialog();
    const fileRef = useRef<HTMLInputElement>(null);
    const cameraRef = useRef<HTMLInputElement>(null);
    const restoredRef = useRef(false);

    const set = <K extends keyof PostInitial>(key: K, value: PostInitial[K]) =>
        setFields((f) => ({ ...f, [key]: value }));

    const subcategories = useMemo(
        () => categories.find((c) => String(c.id) === fields.categoryId)?.subcategories ?? [],
        [categories, fields.categoryId],
    );
    const categoryName = categories.find((c) => String(c.id) === fields.categoryId)?.name;
    const subcategoryName = subcategories.find((s) => String(s.id) === fields.subcategoryId)?.name;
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
            delete draftFields.condition;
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
        setStep(1);
        setDraftRestored(false);
    };

    const addFiles = async (list: FileList | File[]) => {
        const files = Array.from(list);
        if (!files.length) return;
        const room = MAX_PHOTOS - photos.length;
        if (room <= 0) {
            setNotice(`Maximum ${MAX_PHOTOS} photos. Remove one to add another.`);
            return;
        }
        setBusy(true);
        setNotice(files.length > room ? `Only ${room} more photo${room === 1 ? '' : 's'} fit, the rest were skipped.` : null);
        const added: Photo[] = [];
        for (const file of files.slice(0, room)) {
            try {
                const c = await compressPhoto(file);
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
                setNotice(e instanceof Error ? e.message : 'That photo could not be added.');
            }
        }
        setPhotos((p) => [...p, ...added]);
        setBusy(false);
    };

    const removePhoto = (key: string) => {
        setPhotos((p) => {
            const target = p.find((x) => x.key === key);
            if (target?.existingId) setRemovedIds((r) => [...r, target.existingId!]);
            return p.filter((x) => x.key !== key);
        });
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
    // without it. Tenure is only for houses, and the Rent or
    // Sale subcategory already answers it.
    const needsFuel = categoryName === 'Automotives' && subcategoryName === 'Cars';
    const needsTenure = categoryName === 'Houses' && subcategoryName !== 'Rent' && subcategoryName !== 'Sale';

    const stepValid = (s: number): boolean => {
        if (s === 1) return fields.location !== '';
        if (s === 2) return photos.length >= 1;
        if (s === 3) return fields.title.trim().length >= 3 && fields.subcategoryId !== '' && (!needsTenure || fields.tenure !== '') && (!needsFuel || fields.fuelType !== '');
        if (s === 4) return fields.price !== '' && Number(fields.price) >= 0;
        return stepValid(1) && stepValid(2) && stepValid(3) && stepValid(4);
    };

    const publish = () => {
        if (!stepValid(5) || processing) return;
        const data = new FormData();
        data.append('title', fields.title.trim());
        data.append('subcategory_id', fields.subcategoryId);
        data.append('brand', fields.brand.trim());
        data.append('price', fields.price);
        data.append('negotiable', fields.negotiable ? '1' : '0');
        data.append('description', fields.description.trim());
        data.append('location', fields.location);
        if (fields.tenure) data.append('tenure', fields.tenure);
        if (fields.fuelType) data.append('fuel_type', fields.fuelType);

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
                setErrors(errs as Record<string, string>);
                // Jump to the step with the first error, location first.
                const stepFor = (key: string): number => {
                    if (key === 'location') return 1;
                    if (key.startsWith('images')) return 2;
                    if (['title', 'subcategory_id', 'category_id', 'brand', 'tenure', 'fuel_type', 'description'].includes(key)) return 3;
                    return 4;
                };
                const keys = Object.keys(errs);
                if (keys.length) setStep(Math.min(...keys.map(stepFor)));
            },
            onFinish: () => {
                setProcessing(false);
                setProgress(null);
            },
        });
    };

    const inputCls =
        'bg-card text-foreground focus:border-primary focus:ring-primary/30 w-full rounded-xl border px-4 py-3 text-base outline-none focus:ring-2';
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
                        disabled={i + 1 > step && !stepValid(i + 1)}
                        onClick={() => setStep(i + 1)}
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
                            <select value={fields.location} onChange={(e) => set('location', e.target.value)} className={`${inputCls} pl-12`}>
                                {cities.map((city) => (
                                    <option key={city} value={city}>
                                        {city}
                                    </option>
                                ))}
                            </select>
                        </span>
                        {errors.location && <span className="text-destructive mt-1 block text-sm">{errors.location}</span>}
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
                            type="button"
                            onClick={() => fileRef.current?.click()}
                            onDragOver={(e) => e.preventDefault()}
                            onDrop={(e) => {
                                e.preventDefault();
                                addFiles(e.dataTransfer.files);
                            }}
                            className="border-border hover:bg-accent/50 mt-6 flex w-full flex-col items-center gap-3 rounded-3xl border-2 border-dashed px-6 py-16 text-center transition"
                        >
                            <span className="bg-muted flex h-16 w-16 items-center justify-center rounded-full">
                                <Camera className="h-7 w-7" />
                            </span>
                            <span className="text-lg font-semibold">Add photos</span>
                            <span className="text-muted-foreground text-sm">Tap to pick from your gallery, or drop photos here</span>
                        </button>
                    ) : (
                        <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3">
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
                    {errors.images && <p className="text-destructive mt-3 text-sm">{errors.images}</p>}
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
                                value={fields.title}
                                onChange={(e) => set('title', e.target.value)}
                                placeholder="Samsung Galaxy A54 128GB"
                                maxLength={255}
                                className={`${inputCls} mt-2`}
                            />
                            <span className="text-muted-foreground mt-1.5 block text-sm">
                                Brand plus item plus model works best. Buyers search those words.
                            </span>
                            {errors.title && <span className="text-destructive mt-1 block text-sm">{errors.title}</span>}
                        </label>
                    </div>

                    <div>
                        <p className="text-sm font-medium">Category</p>
                        <div className="mt-3 flex flex-wrap gap-2">
                            {categories.map((c) => (
                                <button
                                    key={c.id}
                                    type="button"
                                    className={chipCls(fields.categoryId === String(c.id))}
                                    onClick={() => {
                                        set('categoryId', String(c.id));
                                        set('subcategoryId', '');
                                        set('tenure', '');
                                        set('fuelType', '');
                                    }}
                                >
                                    {cap(c.name)}
                                </button>
                            ))}
                        </div>
                        {fields.categoryId && (
                            <>
                                <p className="mt-5 text-sm font-medium">Subcategory</p>
                                <div className="mt-3 flex flex-wrap gap-2">
                                    {subcategories.map((s) => (
                                        <button
                                            key={s.id}
                                            type="button"
                                            className={chipCls(fields.subcategoryId === String(s.id))}
                                            onClick={() => {
                                                set('subcategoryId', String(s.id));
                                                if (categoryName === 'Houses' && s.name === 'Rent') set('tenure', 'rent');
                                                if (categoryName === 'Houses' && s.name === 'Sale') set('tenure', 'sale');
                                                if (!(categoryName === 'Automotives' && s.name === 'Cars')) set('fuelType', '');
                                            }}
                                        >
                                            {cap(s.name)}
                                        </button>
                                    ))}
                                </div>
                                {subcategories.length === 0 && (
                                    <p className="text-muted-foreground mt-2 text-sm">No subcategories here yet. Pick another category to post.</p>
                                )}
                            </>
                        )}
                        {errors.subcategory_id && <p className="text-destructive mt-2 text-sm">{errors.subcategory_id}</p>}
                    </div>

                    {needsTenure && (
                        <div>
                            <p className="text-sm font-medium">Rent or selling</p>
                            <div className="mt-3 flex flex-wrap gap-2">
                                {[['rent', 'For rent'], ['sale', 'For sale']].map(([v, label]) => (
                                    <button key={v} type="button" className={chipCls(fields.tenure === v)} onClick={() => set('tenure', v)}>{label}</button>
                                ))}
                            </div>
                            {errors.tenure && <p className="text-destructive mt-2 text-sm">{errors.tenure}</p>}
                        </div>
                    )}
                    {needsFuel && (
                        <div>
                            <p className="text-sm font-medium">Fuel type</p>
                            <div className="mt-3 flex flex-wrap gap-2">
                                {[['ev', 'EV'], ['petrol', 'Petrol'], ['diesel', 'Diesel'], ['hybrid', 'Hybrid']].map(([v, label]) => (
                                    <button key={v} type="button" className={chipCls(fields.fuelType === v)} onClick={() => set('fuelType', v)}>{label}</button>
                                ))}
                            </div>
                            {errors.fuel_type && <p className="text-destructive mt-2 text-sm">{errors.fuel_type}</p>}
                        </div>
                    )}


                    <label className="block">
                        <span className="text-sm font-medium">
                            Brand <span className="text-muted-foreground font-normal">(optional)</span>
                        </span>
                        <input
                            value={fields.brand}
                            onChange={(e) => set('brand', e.target.value)}
                            placeholder="Samsung"
                            maxLength={255}
                            className={`${inputCls} mt-2`}
                        />
                        {errors.brand && <span className="text-destructive mt-1 block text-sm">{errors.brand}</span>}
                    </label>

                    <label className="block">
                        <span className="text-sm font-medium">
                            Description <span className="text-muted-foreground font-normal">(optional)</span>
                        </span>
                        <textarea
                            value={fields.description}
                            onChange={(e) => set('description', e.target.value)}
                            rows={6}
                            maxLength={5000}
                            placeholder={'How long have you used it?\nAny defects or missing parts?\nWhat is included in the box?\nWhy are you selling?'}
                            className={`${inputCls} mt-2 resize-y`}
                        />
                        <span className="text-muted-foreground mt-1.5 block text-sm">
                            Honest details about defects build trust and reduce wasted calls.
                        </span>
                        {errors.description && <span className="text-destructive mt-1 block text-sm">{errors.description}</span>}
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
                                    value={fields.price}
                                    onChange={(e) => set('price', e.target.value.replace(/[^0-9.]/g, ''))}
                                    inputMode="decimal"
                                    placeholder="25,000"
                                    className={`${inputCls} py-4 pl-16 text-2xl font-bold`}
                                />
                            </span>
                            {fields.price && <span className="text-muted-foreground mt-1.5 block text-sm">{formatPrice(fields.price)}</span>}
                            {errors.price && <span className="text-destructive mt-1 block text-sm">{errors.price}</span>}
                        </label>

                        <button
                            type="button"
                            role="switch"
                            aria-checked={fields.negotiable}
                            onClick={() => set('negotiable', !fields.negotiable)}
                            className="mt-5 flex w-full items-center justify-between gap-4 rounded-2xl border px-4 py-4 text-left"
                        >
                            <span>
                                <span className="block font-medium">Negotiable</span>
                                <span className="text-muted-foreground block text-sm">
                                    {fields.negotiable ? 'Buyers can offer a lower price.' : 'Price is fixed.'}
                                </span>
                            </span>
                            <span className={`relative h-7 w-12 shrink-0 rounded-full transition ${fields.negotiable ? 'bg-brand' : 'bg-muted'}`}>
                                <span
                                    className={`bg-white absolute top-1 h-5 w-5 rounded-full shadow transition-all ${fields.negotiable ? 'left-6' : 'left-1'}`}
                                />
                            </span>
                        </button>
                    </div>


                </section>
            )}

            {/* Step 5: Review */}
            {step === 5 && (
                <section className="mt-8">
                    <h2 className="text-xl font-semibold">Review your listing</h2>
                    <p className="text-muted-foreground mt-1 text-sm">This is how buyers will see it.</p>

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
                                ...(fields.brand ? [['Brand', fields.brand, 3] as [string, string, number]] : []),
                                ['Price', `${formatPrice(fields.price)}, ${fields.negotiable ? 'negotiable' : 'fixed'}`, 4],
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
                            onClick={() => setStep((s) => Math.min(5, s + 1))}
                            disabled={!stepValid(step) || busy}
                            className="bg-brand text-white hover:bg-brand-hover inline-flex items-center gap-1.5 rounded-full px-7 py-3 font-semibold transition disabled:opacity-40"
                        >
                            Continue <ArrowRight className="h-4 w-4" />
                        </button>
                    ) : (
                        <button
                            type="button"
                            onClick={publish}
                            disabled={!stepValid(5) || processing}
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
