import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Head, Link, router, usePage } from '@inertiajs/react';
import {
    ArrowLeft,
    BadgeCheck,
    Banknote,
    CalendarDays,
    CheckCircle2,
    ChevronLeft,
    ChevronRight,
    Flag,
    Fuel,
    Home,
    LayoutGrid,
    MapPin,
    MessageCircle,
    Pencil,
    Phone,
    Share2,
    ShieldCheck,
    Star,
    Tag,
    Trash2,
    X,
    type LucideIcon,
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
    expires_at: string | null;
    days_remaining: number | null;
    views_count: number;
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

const formatBirr = (price: number) => `${price.toLocaleString('en-US', { maximumFractionDigits: price % 1 === 0 ? 0 : 2 })} Birr`;

const initials = (name: string | null) =>
    (name || 'ET')
        .split(' ')
        .map((part) => part[0])
        .slice(0, 2)
        .join('')
        .toUpperCase();

const capitalize = (value: string) => value.charAt(0).toUpperCase() + value.slice(1);

function ReportPanel({ url, label, onClose }: { url: string; label: string; onClose: () => void }) {
    const [reason, setReason] = useState('');
    const [details, setDetails] = useState('');

    return (
        <form
            className="space-y-2 border-b border-neutral-800 bg-neutral-950 px-4 py-3"
            onSubmit={(e) => {
                e.preventDefault();
                router.post(url, { reason, details }, { preserveScroll: true, onSuccess: onClose });
            }}
        >
            <p className="text-sm font-semibold text-white">{label}</p>
            <label className="flex flex-col gap-1 text-xs font-medium text-neutral-300">
                Reason
                <select
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                    required
                    className="h-10 rounded-lg border border-neutral-700 bg-black px-3 text-sm text-white"
                >
                    <option value="">Choose a reason</option>
                    <option value="Scam or fraud">Scam or fraud</option>
                    <option value="Prohibited item">Prohibited item</option>
                    <option value="Misleading listing">Misleading listing</option>
                    <option value="Spam">Spam</option>
                    <option value="Other">Other</option>
                </select>
            </label>
            <label className="flex flex-col gap-1 text-xs font-medium text-neutral-300">
                Details (optional)
                <textarea
                    value={details}
                    onChange={(e) => setDetails(e.target.value)}
                    rows={2}
                    className="rounded-lg border border-neutral-700 bg-black px-3 py-2 text-sm text-white"
                />
            </label>
            <div className="flex gap-2">
                <button
                    type="submit"
                    className="bg-brand hover:bg-brand-hover inline-flex min-h-10 items-center rounded-lg px-4 text-sm font-semibold text-white transition"
                >
                    Send report
                </button>
                <button
                    type="button"
                    onClick={onClose}
                    className="inline-flex min-h-10 items-center rounded-lg border border-neutral-700 px-4 text-sm font-medium text-white"
                >
                    Cancel
                </button>
            </div>
        </form>
    );
}

/**
 * Listing detail: the exact same screen as the app (AfroTie
 * reference, Wondwosen 2026-12-30), made responsive. Same element
 * order at every width: crimson top bar, photo with counter,
 * three-column stats bar, crimson price with star, title,
 * attribute rows, description, Call/Message Advertiser. Wider
 * screens scale the centered column up; nothing rearranges into
 * a desktop layout, and site chrome stays off this screen so the
 * exact-screen look holds.
 */
export default function ProductDetails({ product }: { product: ProductDetail }) {
    const images =
        product.images.length > 0
            ? product.images
            : [{ thumb_url: null, medium_url: '/headPhones.jpg', url: '/headPhones.jpg', is_primary: true, position: 0 }];
    const primaryIndex = Math.max(
        0,
        images.findIndex((image) => image.is_primary),
    );
    const [index, setIndex] = useState(primaryIndex);
    const [lightbox, setLightbox] = useState(false);
    const [saved, setSaved] = useState(product.is_watchlisted);
    const [reportOpen, setReportOpen] = useState(false);
    const [reportSellerOpen, setReportSellerOpen] = useState(false);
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

    const goBack = () => {
        if (typeof window !== 'undefined' && window.history.length > 1) {
            window.history.back();
        } else {
            router.get('/');
        }
    };

    const toggleSaved = () => {
        if (!authUser) {
            router.get('/login');
            return;
        }
        setSaved((v) => !v);
        router.post(`/products/${product.id}/watchlist`, {}, { preserveScroll: true, onError: () => setSaved((v) => !v) });
    };

    const openReport = () => {
        if (!authUser) {
            router.get('/login');
            return;
        }
        setReportSellerOpen(false);
        setReportOpen((v) => !v);
    };

    const priceLabel =
        product.tenure === 'rent'
            ? `${formatBirr(product.price)} / month`
            : product.tenure === 'sale'
              ? `${formatBirr(product.price)} - For Sale`
              : formatBirr(product.price);

    const daysLeftLabel =
        product.days_remaining === null
            ? 'Days left unavailable'
            : product.days_remaining <= 0
              ? 'Last day'
              : product.days_remaining === 1
                ? '1 day left'
                : `${product.days_remaining} days left`;

    const attributes: Array<{ icon: LucideIcon; text: string }> = [
        ...(product.condition ? [{ icon: BadgeCheck, text: capitalize(product.condition) }] : []),
        ...(product.fuel_type
            ? [
                  {
                      icon: Fuel,
                      text: product.fuel_type === 'ev' ? 'EV · Electric' : `${capitalize(product.fuel_type)} fuel`,
                  },
              ]
            : []),
        ...(product.tenure ? [{ icon: Home, text: product.tenure === 'rent' ? 'For rent' : 'For sale' }] : []),
        ...(product.brand ? [{ icon: Tag, text: product.brand }] : []),
        ...(product.category
            ? [
                  {
                      icon: LayoutGrid,
                      text: product.subcategory ? `${product.category.name} · ${product.subcategory.name}` : product.category.name,
                  },
              ]
            : []),
        ...(product.location ? [{ icon: MapPin, text: product.location }] : []),
        { icon: Banknote, text: product.negotiable ? 'Negotiable price' : 'Fixed price' },
        ...(product.posted_at
            ? [
                  {
                      icon: CalendarDays,
                      text: `Posted at ${new Date(product.posted_at).toLocaleDateString('en-GB', {
                          day: 'numeric',
                          month: 'short',
                          year: 'numeric',
                      })}`,
                  },
              ]
            : []),
    ];

    return (
        <div className="min-h-screen bg-black text-white">
            <Head title={product.title} />

            <div className="mx-auto flex min-h-screen w-full max-w-3xl flex-col border-neutral-900 sm:border-x">
                {/* Crimson top bar: back far left, truncated title,
                    share then report flag at the far right. */}
                <header className="bg-brand sticky top-0 z-40 flex h-14 items-center gap-1 px-2 text-white shadow-md">
                    <button
                        type="button"
                        onClick={goBack}
                        aria-label="Back"
                        className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full transition hover:bg-white/15"
                    >
                        <ArrowLeft className="h-6 w-6" />
                    </button>
                    <h1 className="min-w-0 flex-1 truncate text-base font-medium sm:text-lg">{product.title}</h1>
                    <button
                        type="button"
                        onClick={share}
                        aria-label="Share listing"
                        className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full transition hover:bg-white/15"
                    >
                        <Share2 className="h-5 w-5" />
                    </button>
                    {!product.is_owner && (
                        <button
                            type="button"
                            onClick={openReport}
                            aria-label="Report listing"
                            aria-expanded={reportOpen}
                            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full transition hover:bg-white/15"
                        >
                            <Flag className="h-5 w-5" />
                        </button>
                    )}
                </header>

                {reportOpen && !product.is_owner && (
                    <ReportPanel url={`/products/${product.id}/report`} label="Report listing" onClose={() => setReportOpen(false)} />
                )}
                {copied && (
                    <p role="status" className="border-b border-neutral-800 bg-neutral-950 px-4 py-2 text-sm text-green-400">
                        Link copied
                    </p>
                )}

                {product.is_sold && (
                    <div role="status" className="flex items-center gap-3 bg-neutral-900 px-4 py-3 text-white">
                        <CheckCircle2 className="h-5 w-5 shrink-0" />
                        <p className="text-sm font-semibold">This item is sold.</p>
                    </div>
                )}
                {product.moderation_status && product.moderation_status !== 'visible' && (
                    <div role="alert" className="bg-brand flex items-start gap-3 px-4 py-3 text-white">
                        <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0" />
                        <p className="text-sm">
                            <span className="font-semibold">This listing is {product.moderation_status} by moderation</span> and does not show in
                            browse.
                            {product.moderation_reason ? ` Reason: ${product.moderation_reason}` : ''}
                        </p>
                    </div>
                )}

                {/* Photo gallery with counter */}
                <div
                    className="group relative aspect-[4/3] w-full overflow-hidden bg-neutral-900 sm:aspect-[16/10]"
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
                    {product.is_featured && (
                        <span className="bg-brand absolute top-3 left-3 rounded-full px-2.5 py-0.5 text-xs font-semibold text-white">Featured</span>
                    )}
                    {images.length > 1 && (
                        <>
                            <button
                                type="button"
                                onClick={prev}
                                aria-label="Previous image"
                                className="absolute top-1/2 left-3 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-black/55 text-white transition hover:bg-black/75"
                            >
                                <ChevronLeft className="h-5 w-5" />
                            </button>
                            <button
                                type="button"
                                onClick={next}
                                aria-label="Next image"
                                className="absolute top-1/2 right-3 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-black/55 text-white transition hover:bg-black/75"
                            >
                                <ChevronRight className="h-5 w-5" />
                            </button>
                        </>
                    )}
                </div>
                <p
                    aria-label={`Photo ${index + 1} of ${images.length}`}
                    className="bg-black py-1.5 text-center text-sm text-neutral-300 tabular-nums"
                >
                    {index + 1}/{images.length}
                </p>

                {/* Three-column stats bar */}
                <div className="grid grid-cols-[0.9fr_0.8fr_1.3fr] bg-neutral-900 text-center text-[11px] whitespace-nowrap text-neutral-100 min-[420px]:text-xs sm:text-sm">
                    <p className="truncate px-1 py-2.5" title={`Seen ${product.views_count.toLocaleString('en-US')} times`}>
                        Seen {product.views_count.toLocaleString('en-US')} times
                    </p>
                    <p className="truncate border-x border-neutral-700 px-1 py-2.5" title={daysLeftLabel}>
                        {daysLeftLabel}
                    </p>
                    <p className="truncate px-1 py-2.5" title={product.posted_ago ? `Posted ${product.posted_ago}` : undefined}>
                        {product.posted_ago ? `Posted ${product.posted_ago}` : 'Posted'}
                    </p>
                </div>

                {/* Crimson price row with star */}
                <div className="flex items-center justify-between gap-3 px-4 pt-4">
                    <p className="text-brand min-w-0 text-2xl font-bold tracking-tight tabular-nums sm:text-3xl">{priceLabel}</p>
                    <button
                        type="button"
                        onClick={toggleSaved}
                        aria-label={saved ? 'Remove from watchlist' : 'Save to watchlist'}
                        aria-pressed={saved}
                        className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full transition hover:bg-neutral-900"
                    >
                        <Star className={`h-7 w-7 ${saved ? 'fill-[#d90429] text-[#d90429]' : 'text-white'}`} />
                    </button>
                </div>
                {product.negotiable && <p className="px-4 pt-1 text-xs font-medium text-neutral-400">Negotiable</p>}

                <h2 className="px-4 pt-2 text-lg font-semibold sm:text-xl">{product.title}</h2>

                {/* Attribute rows */}
                <div className="mt-3 divide-y divide-neutral-800 border-y border-neutral-800">
                    {attributes.map(({ icon: Icon, text }) => (
                        <p key={text} className="flex items-center gap-3 px-4 py-3 text-[15px] text-neutral-100">
                            <Icon className="text-brand h-5 w-5 shrink-0" aria-hidden />
                            <span className="min-w-0">{text}</span>
                        </p>
                    ))}
                </div>

                {product.description && (
                    <p className="px-4 py-4 text-[15px] leading-relaxed whitespace-pre-line text-neutral-200">{product.description}</p>
                )}

                {/* Seller */}
                <div className="flex items-center gap-3 border-t border-neutral-800 px-4 py-4">
                    <Avatar className="h-12 w-12 shrink-0">
                        <AvatarImage src={product.seller.avatar_url ?? undefined} alt={product.seller.name || 'ET COM seller'} />
                        <AvatarFallback className="bg-brand font-semibold text-white">{initials(product.seller.name)}</AvatarFallback>
                    </Avatar>
                    <div className="min-w-0">
                        <p className="flex items-center gap-1.5 font-semibold">
                            <span className="truncate">{product.seller.name || 'ET COM seller'}</span>
                            {product.seller.is_verified && <BadgeCheck className="h-4.5 w-4.5 shrink-0 text-sky-500" aria-label="Verified seller" />}
                        </p>
                        <p className="text-sm text-neutral-400">
                            {product.seller.member_since && <>Member since {product.seller.member_since} · </>}
                            {product.seller.listings_count} {product.seller.listings_count === 1 ? 'listing' : 'listings'}
                            {phone && <> · {phone}</>}
                        </p>
                    </div>
                </div>

                <p className="flex gap-2 px-4 pb-4 text-xs leading-relaxed text-neutral-400">
                    <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" />
                    Meet in a public place, check the item before paying, and never send money in advance.
                </p>

                {!product.is_owner && product.seller.id && (
                    <div className="px-4 pb-4">
                        <button
                            type="button"
                            onClick={() => {
                                if (!authUser) {
                                    router.get('/login');
                                    return;
                                }
                                setReportOpen(false);
                                setReportSellerOpen((v) => !v);
                            }}
                            className="inline-flex min-h-10 items-center gap-1.5 rounded-full px-3 text-sm font-medium text-neutral-300 transition hover:text-white"
                        >
                            <Flag className="h-4 w-4" /> Report seller
                        </button>
                        {reportSellerOpen && (
                            <ReportPanel
                                url={`/users/${product.seller.id}/report`}
                                label="Report seller"
                                onClose={() => setReportSellerOpen(false)}
                            />
                        )}
                    </div>
                )}

                {product.is_owner && (
                    <div className="space-y-2 px-4 pb-6">
                        <div className="grid grid-cols-2 gap-2">
                            <Link
                                href={`/products/${product.slug}/edit`}
                                className="bg-brand hover:bg-brand-hover inline-flex min-h-12 items-center justify-center gap-2 rounded-lg font-semibold text-white transition"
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
                                className="inline-flex min-h-12 items-center justify-center gap-2 rounded-lg border border-neutral-700 font-medium text-white transition hover:bg-neutral-900"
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
                                className="bg-brand hover:bg-brand-hover flex min-h-12 w-full items-center justify-center gap-2 rounded-lg font-semibold text-white transition"
                            >
                                <CheckCircle2 className="h-4 w-4" /> Mark as sold
                            </button>
                        )}
                    </div>
                )}

                {product.can_moderate && (
                    <div className="border-t border-neutral-800 px-4 py-4">
                        <p className="text-[11px] font-semibold tracking-[0.14em] text-neutral-400 uppercase">Moderation</p>
                        <div className="mt-2 flex flex-wrap gap-2">
                            {product.moderation_status === 'visible' ? (
                                <>
                                    <button
                                        type="button"
                                        onClick={() => {
                                            const reason = prompt('Reason for hiding this listing (required)');
                                            if (reason) router.post(`/moderation/products/${product.id}/hide`, { reason }, { preserveScroll: true });
                                        }}
                                        className="inline-flex min-h-10 items-center rounded-full border border-neutral-700 px-4 text-sm font-medium text-white"
                                    >
                                        Hide listing
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => {
                                            const reason = prompt('Reason for removing this listing (required)');
                                            if (reason)
                                                router.post(`/moderation/products/${product.id}/remove`, { reason }, { preserveScroll: true });
                                        }}
                                        className="border-brand text-brand inline-flex min-h-10 items-center rounded-full border px-4 text-sm font-medium"
                                    >
                                        Remove listing
                                    </button>
                                </>
                            ) : (
                                <button
                                    type="button"
                                    onClick={() => router.post(`/moderation/products/${product.id}/restore`, {}, { preserveScroll: true })}
                                    className="bg-brand hover:bg-brand-hover inline-flex min-h-10 items-center rounded-full px-4 text-sm font-semibold text-white transition"
                                >
                                    Restore listing
                                </button>
                            )}
                            <Link
                                href="/moderation"
                                className="inline-flex min-h-10 items-center rounded-full border border-neutral-700 px-4 text-sm font-medium text-white"
                            >
                                Moderation queue
                            </Link>
                        </div>
                    </div>
                )}

                <div className="flex-1" />

                {/* Sticky Call / Message Advertiser */}
                {!product.is_owner && (
                    <div className="sticky bottom-0 z-40 grid grid-cols-2 gap-2 border-t border-neutral-800 bg-black/95 px-3 py-3 backdrop-blur">
                        {phone ? (
                            <a
                                href={`tel:${phone}`}
                                className="bg-brand hover:bg-brand-hover flex min-h-14 items-center justify-center gap-2 rounded-lg px-2 text-center text-sm font-bold tracking-wide text-white uppercase transition sm:text-base"
                            >
                                <Phone className="h-5 w-5 shrink-0" /> Call Advertiser
                            </a>
                        ) : (
                            <span
                                aria-disabled="true"
                                className="flex min-h-14 cursor-not-allowed items-center justify-center gap-2 rounded-lg bg-neutral-800 px-2 text-center text-sm font-bold tracking-wide text-neutral-500 uppercase sm:text-base"
                            >
                                <Phone className="h-5 w-5 shrink-0" /> Call Advertiser
                            </span>
                        )}
                        {phone ? (
                            <a
                                href={`https://wa.me/${phoneDigits}?text=${encodeURIComponent(`Hi, is "${product.title}" still available? ${shareUrl}`)}`}
                                target="_blank"
                                rel="noreferrer"
                                className="border-brand flex min-h-14 items-center justify-center gap-2 rounded-lg border-2 bg-neutral-950 px-2 text-center text-sm font-bold tracking-wide text-white uppercase transition hover:bg-neutral-900 sm:text-base"
                            >
                                <MessageCircle className="text-brand h-5 w-5 shrink-0" /> Message Advertiser
                            </a>
                        ) : (
                            <span
                                aria-disabled="true"
                                className="flex min-h-14 cursor-not-allowed items-center justify-center gap-2 rounded-lg border-2 border-neutral-800 bg-neutral-950 px-2 text-center text-sm font-bold tracking-wide text-neutral-500 uppercase sm:text-base"
                            >
                                <MessageCircle className="h-5 w-5 shrink-0" /> Message Advertiser
                            </span>
                        )}
                        {!phone && <p className="col-span-2 text-center text-xs text-neutral-500">Seller phone is not available for this listing.</p>}
                    </div>
                )}
            </div>

            {/* Lightbox */}
            {lightbox && (
                <div
                    className="fixed inset-0 z-[110] flex items-center justify-center bg-black/95 p-4"
                    role="dialog"
                    aria-modal="true"
                    aria-label="Image viewer"
                >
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
                    <img
                        src={images[index].url || images[index].medium_url || '/headPhones.jpg'}
                        alt={product.title}
                        className="max-h-[90vh] max-w-full rounded-xl object-contain"
                    />
                    <span className="absolute bottom-5 rounded-full bg-white/10 px-3 py-1 text-sm text-white">
                        {index + 1} / {images.length}
                    </span>
                </div>
            )}
        </div>
    );
}
