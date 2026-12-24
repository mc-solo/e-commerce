import { AppSidebarHeader } from '@/components/app-sidebar-header';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import AppLayout from '@/layouts/app-layout';
import { Head, Link, router, usePage } from '@inertiajs/react';
import {
    BadgeCheck,
    ChevronLeft,
    ChevronRight,
    Heart,
    MapPin,
    MessageCircle,
    Pencil,
    Phone,
    Share2,
    ShieldCheck,
    Trash2,
    Flag,
    CheckCircle2,
    X,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';

interface ProductImage {
    thumb_url: string | null;
    medium_url: string | null;
    url: string | null;
    is_primary: boolean;
    position: number;
}

interface ProductDetail {
    id: number;
    slug: string;
    public_id: string;
    url: string;
    title: string;
    description: string | null;
    price: number;
    negotiable: boolean;
    brand: string | null;
    location: string | null;
    condition: string | null;
    category: { name: string; slug: string | null } | null;
    subcategory: { name: string; slug: string | null } | null;
    posted_at: string | null;
    posted_ago: string | null;
    tenure: string | null;
    fuel_type: string | null;
    is_watchlisted: boolean;
    is_owner: boolean;
    is_sold: boolean;
    sold_at: string | null;
    is_featured: boolean;
    moderation_status: string | null;
    moderation_reason: string | null;
    can_moderate: boolean;
    seller: {
        id: number | null;
        name: string | null;
        avatar_url: string | null;
        phone_number: string | null;
        member_since: string | null;
        listings_count: number;
        is_verified: boolean;
    };
    images: ProductImage[];
}

const formatPrice = (price: number) => `ETB ${price.toLocaleString('en-US', { maximumFractionDigits: price % 1 === 0 ? 0 : 2 })}`;

const initials = (name: string | null) =>
    (name || 'ET')
        .split(' ')
        .map((part) => part[0])
        .slice(0, 2)
        .join('')
        .toUpperCase();

function ReportForm({ url, label }: { url: string; label: string }) {
    const [open, setOpen] = useState(false);
    const [reason, setReason] = useState('');
    const [details, setDetails] = useState('');
    const authUser = (usePage().props as any).auth?.user;

    if (!open) {
        return (
            <button
                type="button"
                onClick={() => (authUser ? setOpen(true) : router.get('/login'))}
                className="text-muted-foreground hover:text-foreground inline-flex min-h-10 items-center gap-1.5 rounded-full px-3 text-sm font-medium transition"
            >
                <Flag className="h-4 w-4" /> {label}
            </button>
        );
    }

    return (
        <form
            className="border-border mt-3 space-y-2 rounded-2xl border p-3"
            onSubmit={(e) => {
                e.preventDefault();
                router.post(url, { reason, details }, { preserveScroll: true, onSuccess: () => setOpen(false) });
            }}
        >
            <label className="flex flex-col gap-1 text-xs font-medium">
                Reason
                <select value={reason} onChange={(e) => setReason(e.target.value)} required className="bg-background h-10 rounded-xl border px-3 text-sm">
                    <option value="">Choose a reason</option>
                    <option value="Scam or fraud">Scam or fraud</option>
                    <option value="Prohibited item">Prohibited item</option>
                    <option value="Misleading listing">Misleading listing</option>
                    <option value="Spam">Spam</option>
                    <option value="Other">Other</option>
                </select>
            </label>
            <label className="flex flex-col gap-1 text-xs font-medium">
                Details (optional)
                <textarea value={details} onChange={(e) => setDetails(e.target.value)} rows={2} className="bg-background rounded-xl border px-3 py-2 text-sm" />
            </label>
            <div className="flex gap-2">
                <button type="submit" className="bg-brand hover:bg-brand-hover inline-flex min-h-10 items-center rounded-full px-4 text-sm font-semibold text-black transition">
                    Send report
                </button>
                <button type="button" onClick={() => setOpen(false)} className="hover:bg-accent inline-flex min-h-10 items-center rounded-full border px-4 text-sm font-medium">
                    Cancel
                </button>
            </div>
        </form>
    );
}

export default function ProductDetails({ product }: { product: ProductDetail }) {
    const images = product.images.length > 0 ? product.images : [{ thumb_url: null, medium_url: '/headPhones.jpg', url: '/headPhones.jpg', is_primary: true, position: 0 }];
    const [index, setIndex] = useState(0);
    const [lightbox, setLightbox] = useState(false);
    const [saved, setSaved] = useState(product.is_watchlisted);
    const authUser = (usePage().props as any).auth?.user;
    const [copied, setCopied] = useState(false);
    const [touchX, setTouchX] = useState<number | null>(null);

    const prev = useCallback(() => setIndex((i) => (i - 1 + images.length) % images.length), [images.length]);
    const next = useCallback(() => setIndex((i) => (i + 1) % images.length), [images.length]);

    useEffect(() => {
        if (!lightbox) return;
        const onKey = (e: KeyboardEvent) => {
            if (e.key === 'Escape') setLightbox(false);
            if (e.key === 'ArrowLeft') prev();
            if (e.key === 'ArrowRight') next();
        };
        document.addEventListener('keydown', onKey);
        document.body.style.overflow = 'hidden';
        return () => {
            document.removeEventListener('keydown', onKey);
            document.body.style.overflow = '';
        };
    }, [lightbox, prev, next]);

    const phone = product.seller.phone_number;
    const phoneDigits = phone ? phone.replace(/[^0-9]/g, '') : null;
    const shareUrl = typeof window !== 'undefined' ? window.location.href : product.url;

    const share = async () => {
        try {
            if (navigator.share) {
                await navigator.share({ title: product.title, url: shareUrl });
                return;
            }
            throw new Error('no share');
        } catch {
            try {
                await navigator.clipboard.writeText(shareUrl);
                setCopied(true);
                setTimeout(() => setCopied(false), 2000);
            } catch {
                // clipboard unavailable
            }
        }
    };

    const specs: Array<[string, string]> = [
        ...(product.brand ? [['Brand', product.brand] as [string, string]] : []),
        ...(product.category ? [['Category', product.category.name] as [string, string]] : []),
        ...(product.subcategory ? [['Subcategory', product.subcategory.name] as [string, string]] : []),
        ...(product.condition ? [['Condition', product.condition.charAt(0).toUpperCase() + product.condition.slice(1)] as [string, string]] : []),
        ['Price', product.negotiable ? 'Negotiable' : 'Fixed'] as [string, string],
        ...(product.location ? [['Location', product.location] as [string, string]] : []),
        ...(product.tenure ? [['Tenure', product.tenure === 'rent' ? 'For rent' : 'For sale'] as [string, string]] : []),
        ...(product.fuel_type ? [['Fuel', product.fuel_type === 'ev' ? 'EV · Electric' : product.fuel_type.charAt(0).toUpperCase() + product.fuel_type.slice(1)] as [string, string]] : []),
        ...(product.posted_at ? [['Posted at', new Date(product.posted_at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })] as [string, string]] : []),
    ];

    return (
        <AppLayout>
            <AppSidebarHeader />
            <Head title={product.title} />

            <div className="mx-auto w-full max-w-6xl px-4 pb-28 md:px-6 md:pb-12">
                {/* Breadcrumbs */}
                <nav aria-label="Breadcrumb" className="text-muted-foreground flex flex-wrap items-center gap-1.5 py-4 text-sm">
                    <Link href="/" className="hover:text-foreground">
                        Home
                    </Link>
                    {product.category && (
                        <>
                            <ChevronRight className="h-3.5 w-3.5" />
                            <Link href={`/?q=${encodeURIComponent(product.category.name)}`} className="hover:text-foreground">
                                {product.category.name}
                            </Link>
                        </>
                    )}
                    {product.subcategory && (
                        <>
                            <ChevronRight className="h-3.5 w-3.5" />
                            <span>{product.subcategory.name}</span>
                        </>
                    )}
                </nav>

                {product.is_sold && (
                    <div role="status" className="mb-4 flex items-center gap-3 rounded-2xl bg-neutral-900 px-4 py-3 text-white dark:bg-white dark:text-black">
                        <CheckCircle2 className="h-5 w-5 shrink-0" />
                        <p className="text-sm font-semibold">This item is sold.</p>
                    </div>
                )}
                {product.moderation_status && product.moderation_status !== 'visible' && (
                    <div role="alert" className="bg-brand mb-4 flex items-start gap-3 rounded-2xl px-4 py-3 text-black">
                        <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0" />
                        <p className="text-sm">
                            <span className="font-semibold">This listing is {product.moderation_status} by moderation</span> and does not show in browse.
                            {product.moderation_reason ? ` Reason: ${product.moderation_reason}` : ''}
                        </p>
                    </div>
                )}

                <div className="grid gap-8 lg:grid-cols-[1.5fr_1fr]">
                    {/* Gallery + description */}
                    <div>
                        <div
                            className="border-border group relative aspect-[4/3] overflow-hidden rounded-2xl border bg-neutral-100 dark:bg-neutral-900"
                            onTouchStart={(e) => setTouchX(e.touches[0].clientX)}
                            onTouchEnd={(e) => {
                                if (touchX === null) return;
                                const delta = e.changedTouches[0].clientX - touchX;
                                if (delta > 40) prev();
                                if (delta < -40) next();
                                setTouchX(null);
                            }}
                        >
                            <button type="button" className="h-full w-full cursor-zoom-in" onClick={() => setLightbox(true)} aria-label="Open image viewer">
                                <img
                                    src={images[index].medium_url || images[index].url || '/headPhones.jpg'}
                                    alt={product.title}
                                    className="h-full w-full object-cover"
                                />
                            </button>
                            {images.length > 1 && (
                                <>
                                    <button
                                        type="button"
                                        onClick={prev}
                                        aria-label="Previous image"
                                        className="absolute top-1/2 left-3 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-white/90 text-black shadow transition hover:bg-white"
                                    >
                                        <ChevronLeft className="h-5 w-5" />
                                    </button>
                                    <button
                                        type="button"
                                        onClick={next}
                                        aria-label="Next image"
                                        className="absolute top-1/2 right-3 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-white/90 text-black shadow transition hover:bg-white"
                                    >
                                        <ChevronRight className="h-5 w-5" />
                                    </button>
                                    <span className="absolute right-3 bottom-3 rounded-full bg-black/60 px-2.5 py-1 text-xs font-medium text-white">
                                        {index + 1} / {images.length}
                                    </span>
                                </>
                            )}
                        </div>

                        {images.length > 1 && (
                            <div className="mt-3 flex gap-2 overflow-x-auto pb-1">
                                {images.map((image, i) => (
                                    <button
                                        key={i}
                                        type="button"
                                        onClick={() => setIndex(i)}
                                        aria-label={`Image ${i + 1}`}
                                        className={`h-16 w-20 shrink-0 overflow-hidden rounded-xl ring-2 transition ${i === index ? 'ring-brand' : 'ring-transparent opacity-70 hover:opacity-100'}`}
                                    >
                                        <img src={image.thumb_url || image.medium_url || '/headPhones.jpg'} alt="" className="h-full w-full object-cover" loading="lazy" />
                                    </button>
                                ))}
                            </div>
                        )}

                        <h1 className="mt-6 text-3xl leading-[1.05] font-semibold tracking-[-0.03em] md:text-4xl">{product.title}</h1>
                        <p className="text-muted-foreground mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
                            {product.location && (
                                <span className="inline-flex items-center gap-1">
                                    <MapPin className="h-4 w-4" /> {product.location}
                                </span>
                            )}
                            {product.posted_at && <span>Posted at {new Date(product.posted_at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}{product.posted_ago ? ` · ${product.posted_ago}` : ''}</span>}
                        </p>

                        {product.description && (
                            <section className="mt-8">
                                <h2 className="text-xl font-semibold tracking-tight">Description</h2>
                                <p className="text-muted-foreground mt-2 text-base leading-[1.6] whitespace-pre-line">{product.description}</p>
                            </section>
                        )}

                        {specs.length > 0 && (
                            <section className="mt-8">
                                <h2 className="text-xl font-semibold tracking-tight">Details</h2>
                                <dl className="border-border mt-3 grid grid-cols-2 gap-x-6 gap-y-3 rounded-2xl border p-4 sm:grid-cols-3">
                                    {specs.map(([label, value]) => (
                                        <div key={label}>
                                            <dt className="text-muted-foreground text-[11px] font-semibold tracking-[0.14em] uppercase">{label}</dt>
                                            <dd className="mt-0.5 font-medium">{value}</dd>
                                        </div>
                                    ))}
                                </dl>
                            </section>
                        )}
                    </div>

                    {/* Seller card */}
                    <aside className="lg:sticky lg:top-24 lg:self-start">
                        <div className="border-border bg-card rounded-2xl border p-5">
                            <div className="flex items-start justify-between gap-3">
                                <p className="text-brand-text text-[32px] leading-none font-semibold tracking-[-0.02em] tabular-nums">{formatPrice(product.price)}</p>
                                <div className="flex gap-1">
                                    <button
                                        type="button"
                                        onClick={share}
                                        aria-label="Share listing"
                                        className="hover:bg-accent flex h-10 w-10 items-center justify-center rounded-full transition"
                                    >
                                        <Share2 className="h-5 w-5" />
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => {
                                            if (!authUser) { router.get('/login'); return; }
                                            setSaved((v) => !v);
                                            router.post(`/products/${product.id}/watchlist`, {}, { preserveScroll: true, onError: () => setSaved((v) => !v) });
                                        }}
                                        aria-label="Save listing"
                                        aria-pressed={saved}
                                        className="hover:bg-accent flex h-10 w-10 items-center justify-center rounded-full transition"
                                    >
                                        <Heart className={`h-5 w-5 ${saved ? 'fill-red-500 text-red-500' : ''}`} />
                                    </button>
                                </div>
                            </div>
                            {copied && <p className="mt-1 text-sm text-green-600">Link copied</p>}

                            <div className="mt-3 flex flex-wrap gap-2">
                                {product.brand && <span className="bg-muted rounded-full px-3 py-1 text-xs font-medium">{product.brand}</span>}
                                {product.category && <span className="bg-muted rounded-full px-3 py-1 text-xs font-medium">{product.category.name}</span>}
                                <span className="bg-muted rounded-full px-3 py-1 text-xs font-medium">{product.negotiable ? 'Negotiable' : 'Fixed price'}</span>
                            </div>

                            <div className="border-border mt-5 flex items-center gap-3 border-t pt-5">
                                <Avatar className="h-12 w-12 shrink-0">
                                    <AvatarImage src={product.seller.avatar_url ?? undefined} alt={product.seller.name || 'ET COM seller'} />
                                    <AvatarFallback className="bg-primary text-primary-foreground font-semibold">
                                        {initials(product.seller.name)}
                                    </AvatarFallback>
                                </Avatar>
                                <div className="min-w-0">
                                    <p className="flex items-center gap-1.5 font-semibold">
                                        <span className="truncate">{product.seller.name || 'ET COM seller'}</span>
                                        {product.seller.is_verified && <BadgeCheck className="h-4.5 w-4.5 shrink-0 text-sky-500" aria-label="Verified seller" />}
                                    </p>
                                    <p className="text-muted-foreground text-sm">
                                        {product.seller.member_since && <>Member since {product.seller.member_since} · </>}
                                        {product.seller.listings_count} {product.seller.listings_count === 1 ? 'listing' : 'listings'}
                                    </p>
                                </div>
                            </div>

                            {product.is_owner ? (
                                <div className="mt-5 space-y-2">
                                <div className="grid grid-cols-2 gap-2">
                                    <Link
                                        href={`/products/${product.slug}/edit`}
                                        className="bg-primary text-primary-foreground hover:bg-brand-hover inline-flex min-h-12 items-center justify-center gap-2 rounded-full font-semibold transition"
                                    >
                                        <Pencil className="h-4 w-4" /> Edit
                                    </Link>
                                    <button
                                        type="button"
                                        onClick={() => {
                                            if (confirm('Delete this listing? Its link will stop working for everyone.')) {
                                                router.delete(`/products/${product.slug}`);
                                            }
                                        }}
                                        className="inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-red-600 font-medium text-white transition hover:bg-red-700"
                                    >
                                        <Trash2 className="h-4 w-4" /> Delete
                                    </button>
                                </div>
                                {!product.is_sold && (
                                    <button
                                        type="button"
                                        onClick={() => {
                                            if (confirm('Mark this listing as sold? It will leave browse and search.')) {
                                                router.post(`/products/${product.slug}/mark-sold`, {}, { preserveScroll: true });
                                            }
                                        }}
                                        className="bg-brand hover:bg-brand-hover flex min-h-12 w-full items-center justify-center gap-2 rounded-full font-semibold text-black transition"
                                    >
                                        <CheckCircle2 className="h-4 w-4" /> Mark as sold
                                    </button>
                                )}
                                </div>
                            ) : phone ? (
                                <div className="mt-5 space-y-2">
                                    <a
                                        href={`tel:${phone}`}
                                        className="bg-primary text-primary-foreground hover:bg-brand-hover flex min-h-12 items-center justify-center gap-2 rounded-full font-semibold transition"
                                    >
                                        <Phone className="h-5 w-5" /> Call seller
                                    </a>
                                    <div className="grid grid-cols-2 gap-2">
                                        <a
                                            href={`https://wa.me/${phoneDigits}?text=${encodeURIComponent(`Hi, is "${product.title}" still available? ${shareUrl}`)}`}
                                            target="_blank"
                                            rel="noreferrer"
                                            className="border-border hover:bg-accent inline-flex min-h-11 items-center justify-center gap-2 rounded-full border font-medium transition"
                                        >
                                            <MessageCircle className="h-4 w-4" /> WhatsApp
                                        </a>
                                        <a
                                            href={`https://t.me/share/url?url=${encodeURIComponent(shareUrl)}&text=${encodeURIComponent(product.title)}`}
                                            target="_blank"
                                            rel="noreferrer"
                                            className="border-border hover:bg-accent inline-flex min-h-11 items-center justify-center gap-2 rounded-full border font-medium transition"
                                        >
                                            <Share2 className="h-4 w-4" /> Telegram
                                        </a>
                                    </div>
                                    <p className="text-muted-foreground pt-1 text-center text-sm">{phone}</p>
                                </div>
                            ) : (
                                <p className="text-muted-foreground mt-5 text-sm">Seller phone is not available for this listing.</p>
                            )}

                            <p className="text-muted-foreground mt-5 flex gap-2 text-xs leading-relaxed">
                                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" />
                                Meet in a public place, check the item before paying, and never send money in advance.
                            </p>

                            {!product.is_owner && (
                                <div className="mt-3 flex flex-wrap">
                                    <ReportForm url={`/products/${product.id}/report`} label="Report listing" />
                                    {product.seller.id && <ReportForm url={`/users/${product.seller.id}/report`} label="Report seller" />}
                                </div>
                            )}

                            {product.can_moderate && (
                                <div className="border-border mt-4 border-t pt-4">
                                    <p className="text-muted-foreground text-[11px] font-semibold tracking-[0.14em] uppercase">Moderation</p>
                                    <div className="mt-2 flex flex-wrap gap-2">
                                        {product.moderation_status === 'visible' ? (
                                            <>
                                                <button
                                                    type="button"
                                                    onClick={() => {
                                                        const reason = prompt('Reason for hiding this listing (required)');
                                                        if (reason) router.post(`/moderation/products/${product.id}/hide`, { reason }, { preserveScroll: true });
                                                    }}
                                                    className="hover:bg-accent inline-flex min-h-10 items-center rounded-full border px-4 text-sm font-medium"
                                                >
                                                    Hide listing
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() => {
                                                        const reason = prompt('Reason for removing this listing (required)');
                                                        if (reason) router.post(`/moderation/products/${product.id}/remove`, { reason }, { preserveScroll: true });
                                                    }}
                                                    className="border-destructive/40 text-destructive hover:bg-destructive/10 inline-flex min-h-10 items-center rounded-full border px-4 text-sm font-medium"
                                                >
                                                    Remove listing
                                                </button>
                                            </>
                                        ) : (
                                            <button
                                                type="button"
                                                onClick={() => router.post(`/moderation/products/${product.id}/restore`, {}, { preserveScroll: true })}
                                                className="bg-brand hover:bg-brand-hover inline-flex min-h-10 items-center rounded-full px-4 text-sm font-semibold text-black transition"
                                            >
                                                Restore listing
                                            </button>
                                        )}
                                        <Link href="/moderation" className="hover:bg-accent inline-flex min-h-10 items-center rounded-full border px-4 text-sm font-medium">
                                            Moderation queue
                                        </Link>
                                    </div>
                                </div>
                            )}
                        </div>
                    </aside>
                </div>
            </div>

            {/* Mobile sticky bar */}
            {!product.is_owner && phone && (
                <div className="border-border bg-background/95 fixed right-0 bottom-0 left-0 z-40 flex items-center gap-3 border-t px-4 py-3 backdrop-blur lg:hidden">
                    <p className="text-brand-text text-lg font-semibold whitespace-nowrap tabular-nums">{formatPrice(product.price)}</p>
                    <a
                        href={`tel:${phone}`}
                        className="bg-primary text-primary-foreground flex min-h-12 flex-1 items-center justify-center gap-2 rounded-full font-semibold"
                    >
                        <Phone className="h-5 w-5" /> Call seller
                    </a>
                </div>
            )}

            {/* Lightbox */}
            {lightbox && (
                <div className="fixed inset-0 z-[110] flex items-center justify-center bg-black/95 p-4" role="dialog" aria-modal="true" aria-label="Image viewer">
                    <button
                        type="button"
                        onClick={() => setLightbox(false)}
                        aria-label="Close image viewer"
                        className="absolute top-4 right-4 flex h-11 w-11 items-center justify-center rounded-full bg-white/10 text-white transition hover:bg-white/20"
                    >
                        <X className="h-6 w-6" />
                    </button>
                    {images.length > 1 && (
                        <>
                            <button
                                type="button"
                                onClick={prev}
                                aria-label="Previous image"
                                className="absolute left-3 flex h-11 w-11 items-center justify-center rounded-full bg-white/10 text-white transition hover:bg-white/20"
                            >
                                <ChevronLeft className="h-6 w-6" />
                            </button>
                            <button
                                type="button"
                                onClick={next}
                                aria-label="Next image"
                                className="absolute right-3 flex h-11 w-11 items-center justify-center rounded-full bg-white/10 text-white transition hover:bg-white/20"
                            >
                                <ChevronRight className="h-6 w-6" />
                            </button>
                        </>
                    )}
                    <img src={images[index].url || images[index].medium_url || '/headPhones.jpg'} alt={product.title} className="max-h-[90vh] max-w-full rounded-xl object-contain" />
                    <span className="absolute bottom-5 rounded-full bg-white/10 px-3 py-1 text-sm text-white">
                        {index + 1} / {images.length}
                    </span>
                </div>
            )}
        </AppLayout>
    );
}
