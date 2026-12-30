import { useConfirmDialog } from '@/components/confirm-dialog';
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
    Eye,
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
    Timer,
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

/** Visible keyboard focus on desktop/tablet interactive elements. */
const focusRing = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white';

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
 * Listing detail. Under 768px this is the exact locked screen as the
 * app (AfroTie reference, Wondwosen 2026-12-30): crimson top bar,
 * photo with counter, three-column stats bar, crimson price with
 * star, title, attribute rows, description, sticky Call/Message.
 * From 768px up (issue #89) the same data and handlers render as a
 * marketplace desktop layout: breadcrumb, gallery with thumbnails
 * and details on the left, sticky price/contact panel on the right;
 * 768-1023px stacks panel first over a full-width gallery.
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
    const { confirm, promptReason } = useConfirmDialog();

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

    // Desktop gallery keyboard navigation (lightbox closed, not typing).
    useEffect(() => {
        if (lightbox || images.length < 2) return;
        const onKey = (e: KeyboardEvent) => {
            if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
            if (!window.matchMedia('(min-width: 768px)').matches) return;
            const target = e.target as HTMLElement | null;
            if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT' || target.isContentEditable)) {
                return;
            }
            if (e.key === 'ArrowLeft') prev();
            if (e.key === 'ArrowRight') next();
        };
        document.addEventListener('keydown', onKey);
        return () => document.removeEventListener('keydown', onKey);
    }, [lightbox, images.length, prev, next]);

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

    const openReportSeller = () => {
        if (!authUser) {
            router.get('/login');
            return;
        }
        setReportOpen(false);
        setReportSellerOpen((v) => !v);
    };

    const priceLabel =
        product.tenure === 'rent'
            ? `${formatBirr(product.price)} / month`
            : product.tenure === 'sale'
              ? `${formatBirr(product.price)} - For Sale`
              : formatBirr(product.price);

    // Desktop panel: big price without the "- For Sale" suffix; the
    // tenure moves to the sub-line under it.
    const desktopPrice = product.tenure === 'rent' ? `${formatBirr(product.price)} / month` : formatBirr(product.price);
    const tenureLabel = product.tenure === 'rent' ? 'For rent' : product.tenure === 'sale' ? 'For Sale' : null;

    const daysLeftLabel =
        product.days_remaining === null
            ? 'Days left unavailable'
            : product.days_remaining <= 0
              ? 'Last day'
              : product.days_remaining === 1
                ? '1 day left'
                : `${product.days_remaining} days left`;

    const postedDateLabel = product.posted_at
        ? new Date(product.posted_at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
        : null;

    // Real fields only. `text` is the locked mobile row; `label`/`value`
    // are the same facts for the desktop details grid.
    const attributes: Array<{ icon: LucideIcon; text: string; label: string; value: string }> = [
        ...(product.fuel_type
            ? [
                  {
                      icon: Fuel,
                      text: product.fuel_type === 'ev' ? 'EV · Electric' : `${capitalize(product.fuel_type)} fuel`,
                      label: 'Fuel',
                      value: product.fuel_type === 'ev' ? 'EV · Electric' : capitalize(product.fuel_type),
                  },
              ]
            : []),
        ...(product.tenure
            ? [
                  {
                      icon: Home,
                      text: product.tenure === 'rent' ? 'For rent' : 'For sale',
                      label: 'Listing type',
                      value: product.tenure === 'rent' ? 'For rent' : 'For sale',
                  },
              ]
            : []),
        ...(product.brand ? [{ icon: Tag, text: product.brand, label: 'Brand', value: product.brand }] : []),
        ...(product.category
            ? [
                  {
                      icon: LayoutGrid,
                      text: product.subcategory ? `${product.category.name} · ${product.subcategory.name}` : product.category.name,
                      label: 'Category',
                      value: product.subcategory ? `${product.category.name} · ${product.subcategory.name}` : product.category.name,
                  },
              ]
            : []),
        ...(product.location ? [{ icon: MapPin, text: product.location, label: 'Location', value: product.location }] : []),
        {
            icon: Banknote,
            text: product.negotiable ? 'Negotiable price' : 'Fixed price',
            label: 'Price',
            value: product.negotiable ? 'Negotiable' : 'Fixed',
        },
        ...(postedDateLabel ? [{ icon: CalendarDays, text: `Posted at ${postedDateLabel}`, label: 'Posted', value: postedDateLabel }] : []),
    ];

    const whatsappHref = `https://wa.me/${phoneDigits}?text=${encodeURIComponent(`Hi, is "${product.title}" still available? ${shareUrl}`)}`;

    const touchHandlers = {
        onTouchStart: (e: React.TouchEvent) => setTouchX(e.touches[0].clientX),
        onTouchEnd: (e: React.TouchEvent) => {
            if (touchX === null) return;
            const delta = e.changedTouches[0].clientX - touchX;
            if (delta > 40) prev();
            if (delta < -40) next();
            setTouchX(null);
        },
    };

    const renderBanners = (desktop: boolean) => (
        <>
            {product.is_sold && (
                <div role="status" className={`flex items-center gap-3 bg-neutral-900 px-4 py-3 text-white ${desktop ? 'rounded-xl' : ''}`}>
                    <CheckCircle2 className="h-5 w-5 shrink-0" />
                    <p className="text-sm font-semibold">This item is sold.</p>
                </div>
            )}
            {product.moderation_status && product.moderation_status !== 'visible' && (
                <div role="alert" className={`bg-brand flex items-start gap-3 px-4 py-3 text-white ${desktop ? 'rounded-xl' : ''}`}>
                    <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0" />
                    <p className="text-sm">
                        <span className="font-semibold">This listing is {product.moderation_status} by moderation</span> and does not show in browse.
                        {product.moderation_reason ? ` Reason: ${product.moderation_reason}` : ''}
                    </p>
                </div>
            )}
        </>
    );

    const renderSeller = (desktop: boolean) => (
        <div className={desktop ? 'flex items-center gap-3' : 'flex items-center gap-3 border-t border-neutral-800 px-4 py-4'}>
            <Avatar className={desktop ? 'h-[50px] w-[50px] shrink-0' : 'h-12 w-12 shrink-0'}>
                <AvatarImage src={product.seller.avatar_url ?? undefined} alt={product.seller.name || 'ET COM seller'} />
                <AvatarFallback className="bg-brand font-semibold text-white">{initials(product.seller.name)}</AvatarFallback>
            </Avatar>
            <div className="min-w-0">
                <p className={`flex items-center gap-1.5 font-semibold ${desktop ? 'text-base' : ''}`}>
                    <span className="truncate">{product.seller.name || 'ET COM seller'}</span>
                    {product.seller.is_verified && <BadgeCheck className="h-4.5 w-4.5 shrink-0 text-sky-500" aria-label="Verified seller" />}
                </p>
                <p className={desktop ? 'text-[13.5px] text-neutral-400' : 'text-sm text-neutral-400'}>
                    {product.seller.member_since && <>Member since {product.seller.member_since} · </>}
                    {product.seller.listings_count} {product.seller.listings_count === 1 ? 'listing' : 'listings'}
                    {phone && <> · {phone}</>}
                </p>
            </div>
        </div>
    );

    const renderReportSeller = (desktop: boolean) =>
        !product.is_owner && product.seller.id ? (
            <div className={desktop ? '' : 'px-4 pb-4'}>
                <button
                    type="button"
                    onClick={openReportSeller}
                    aria-expanded={reportSellerOpen}
                    className={`inline-flex min-h-10 items-center gap-1.5 rounded-full px-3 text-sm font-medium text-neutral-300 transition hover:text-white ${
                        desktop ? `hover:bg-neutral-900 ${focusRing}` : ''
                    }`}
                >
                    <Flag className="h-4 w-4" /> Report seller
                </button>
                {reportSellerOpen && (
                    <div className={desktop ? 'mt-2 overflow-hidden rounded-xl border border-neutral-800' : ''}>
                        <ReportPanel url={`/users/${product.seller.id}/report`} label="Report seller" onClose={() => setReportSellerOpen(false)} />
                    </div>
                )}
            </div>
        ) : null;

    const renderOwnerActions = (desktop: boolean) =>
        product.is_owner ? (
            <div className={desktop ? '' : 'space-y-2 px-4 pb-6'}>
                <div className={desktop ? 'grid grid-cols-2 gap-2.5' : 'grid grid-cols-2 gap-2'}>
                    <Link
                        href={`/products/${product.slug}/edit`}
                        className={`bg-brand hover:bg-brand-hover inline-flex items-center justify-center gap-2 font-semibold text-white transition ${
                            desktop ? `h-[52px] rounded-xl ${focusRing}` : 'min-h-12 rounded-lg'
                        }`}
                    >
                        <Pencil className="h-4 w-4" /> Edit
                    </Link>
                    <button
                        type="button"
                        onClick={async () => {
                            if (
                                await confirm({
                                    title: 'Delete this listing?',
                                    message: 'Its link will stop working for everyone.',
                                    confirmLabel: 'Delete',
                                    destructive: true,
                                    icon: Trash2,
                                })
                            ) {
                                router.delete(`/products/${product.slug}`);
                            }
                        }}
                        className={`inline-flex items-center justify-center gap-2 border font-medium text-white transition hover:bg-neutral-900 ${
                            desktop ? `h-[52px] rounded-xl border-neutral-700 ${focusRing}` : 'min-h-12 rounded-lg border-neutral-700'
                        }`}
                    >
                        <Trash2 className="h-4 w-4" /> Delete
                    </button>
                </div>
                {!product.is_sold && (
                    <button
                        type="button"
                        onClick={async () => {
                            if (
                                await confirm({
                                    title: 'Mark this listing as sold?',
                                    message: 'It will leave browse and search.',
                                    confirmLabel: 'Mark as sold',
                                    icon: CheckCircle2,
                                })
                            ) {
                                router.post(`/products/${product.slug}/mark-sold`, {}, { preserveScroll: true });
                            }
                        }}
                        className={`bg-brand hover:bg-brand-hover flex w-full items-center justify-center gap-2 font-semibold text-white transition ${
                            desktop ? `mt-2.5 h-[52px] rounded-xl ${focusRing}` : 'min-h-12 rounded-lg'
                        }`}
                    >
                        <CheckCircle2 className="h-4 w-4" /> Mark as sold
                    </button>
                )}
            </div>
        ) : null;

    const renderModeration = (desktop: boolean) =>
        product.can_moderate ? (
            <div
                className={desktop ? 'mt-[30px] rounded-2xl border border-[#262626] bg-[#0a0a0a] px-5 py-4' : 'border-t border-neutral-800 px-4 py-4'}
            >
                <p className="text-[11px] font-semibold tracking-[0.14em] text-neutral-400 uppercase">Moderation</p>
                <div className="mt-2 flex flex-wrap gap-2">
                    {product.moderation_status === 'visible' ? (
                        <>
                            <button
                                type="button"
                                onClick={async () => {
                                    const reason = await promptReason({
                                        title: 'Hide this listing?',
                                        message: 'The seller will see the reason.',
                                        confirmLabel: 'Hide listing',
                                        reasonLabel: 'Reason for hiding this listing (required)',
                                    });
                                    if (reason) router.post(`/moderation/products/${product.id}/hide`, { reason }, { preserveScroll: true });
                                }}
                                className={`inline-flex min-h-10 items-center rounded-full border border-neutral-700 px-4 text-sm font-medium text-white ${desktop ? focusRing : ''}`}
                            >
                                Hide listing
                            </button>
                            <button
                                type="button"
                                onClick={async () => {
                                    const reason = await promptReason({
                                        title: 'Remove this listing?',
                                        message: 'The seller will see the reason.',
                                        confirmLabel: 'Remove listing',
                                        destructive: true,
                                        reasonLabel: 'Reason for removing this listing (required)',
                                    });
                                    if (reason) router.post(`/moderation/products/${product.id}/remove`, { reason }, { preserveScroll: true });
                                }}
                                className={`border-brand text-brand inline-flex min-h-10 items-center rounded-full border px-4 text-sm font-medium ${desktop ? focusRing : ''}`}
                            >
                                Remove listing
                            </button>
                        </>
                    ) : (
                        <button
                            type="button"
                            onClick={() => router.post(`/moderation/products/${product.id}/restore`, {}, { preserveScroll: true })}
                            className={`bg-brand hover:bg-brand-hover inline-flex min-h-10 items-center rounded-full px-4 text-sm font-semibold text-white transition ${desktop ? focusRing : ''}`}
                        >
                            Restore listing
                        </button>
                    )}
                    <Link
                        href="/moderation"
                        className={`inline-flex min-h-10 items-center rounded-full border border-neutral-700 px-4 text-sm font-medium text-white ${desktop ? focusRing : ''}`}
                    >
                        Moderation queue
                    </Link>
                </div>
            </div>
        ) : null;

    return (
        <div className="flex min-h-screen flex-col bg-black text-white">
            <Head title={product.title} />

            {/* Crimson top bar, full width at every size: back far left,
                truncated title, share then report flag at the far right.
                Under 768px the inner row is exactly the locked bar; from
                768px its padding aligns with the content container. */}
            <header className="bg-brand sticky top-0 z-40 text-white shadow-md">
                <div className="mx-auto flex h-14 w-full max-w-3xl items-center gap-1 px-2 md:max-w-[1728px] md:px-[clamp(20px,2.8vw,48px)]">
                    <button
                        type="button"
                        onClick={goBack}
                        aria-label="Back"
                        className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full transition hover:bg-white/15 md:-ml-2.5 ${focusRing}`}
                    >
                        <ArrowLeft className="h-6 w-6" />
                    </button>
                    <h1 className="min-w-0 flex-1 truncate text-base font-medium sm:text-lg">{product.title}</h1>
                    <button
                        type="button"
                        onClick={share}
                        aria-label="Share listing"
                        className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full transition hover:bg-white/15 ${focusRing}`}
                    >
                        <Share2 className="h-5 w-5" />
                    </button>
                    {!product.is_owner && (
                        <button
                            type="button"
                            onClick={openReport}
                            aria-label="Report listing"
                            aria-expanded={reportOpen}
                            className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full transition hover:bg-white/15 md:-mr-2.5 ${focusRing}`}
                        >
                            <Flag className="h-5 w-5" />
                        </button>
                    )}
                </div>
            </header>

            {reportOpen && !product.is_owner && (
                <div className="mx-auto w-full max-w-3xl md:max-w-[1728px] md:px-[clamp(20px,2.8vw,48px)] md:pt-4">
                    <div className="md:overflow-hidden md:rounded-2xl md:border md:border-neutral-800">
                        <ReportPanel url={`/products/${product.id}/report`} label="Report listing" onClose={() => setReportOpen(false)} />
                    </div>
                </div>
            )}
            {copied && (
                <p
                    role="status"
                    className="mx-auto w-full max-w-3xl border-b border-neutral-800 bg-neutral-950 px-4 py-2 text-sm text-green-400 md:max-w-[1728px] md:px-[clamp(20px,2.8vw,48px)]"
                >
                    Link copied
                </p>
            )}

            {/* Locked mobile layout (<768px), unchanged. */}
            <div className="mx-auto flex w-full max-w-3xl flex-1 flex-col border-neutral-900 sm:border-x md:hidden">
                {renderBanners(false)}

                {/* Photo gallery with counter */}
                <div className="group relative aspect-[4/3] w-full overflow-hidden bg-neutral-900 sm:aspect-[16/10]" {...touchHandlers}>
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
                {renderSeller(false)}

                <p className="flex gap-2 px-4 pb-4 text-xs leading-relaxed text-neutral-400">
                    <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" />
                    Meet in a public place, check the item before paying, and never send money in advance.
                </p>

                {renderReportSeller(false)}
                {renderOwnerActions(false)}
                {renderModeration(false)}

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
                                href={whatsappHref}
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

            {/* Tablet/desktop layout (>=768px), issue #89. */}
            <div className="hidden flex-1 md:block">
                <div className="mx-auto w-full max-w-[1728px] px-[clamp(20px,2.8vw,48px)] pt-[22px] pb-14">
                    {/* Breadcrumb: category names are plain text, the
                        detail props carry no category id to link to. */}
                    <nav aria-label="Breadcrumb" className="flex min-w-0 items-center gap-2 text-[13.5px] text-neutral-400">
                        <Link href="/" className={`shrink-0 transition hover:text-white hover:underline ${focusRing}`}>
                            Home
                        </Link>
                        {product.category && (
                            <>
                                <span aria-hidden className="shrink-0 text-neutral-600">
                                    /
                                </span>
                                <span className="shrink-0">{product.category.name}</span>
                            </>
                        )}
                        {product.subcategory && (
                            <>
                                <span aria-hidden className="shrink-0 text-neutral-600">
                                    /
                                </span>
                                <span className="shrink-0">{product.subcategory.name}</span>
                            </>
                        )}
                        <span aria-hidden className="shrink-0 text-neutral-600">
                            /
                        </span>
                        <span aria-current="page" className="min-w-0 truncate font-medium text-white">
                            {product.title}
                        </span>
                    </nav>

                    {(product.is_sold || (product.moderation_status && product.moderation_status !== 'visible')) && (
                        <div className="mt-4 space-y-2">{renderBanners(true)}</div>
                    )}

                    <div className="mt-[18px] grid grid-cols-1 items-start gap-[30px] lg:grid-cols-[minmax(0,1fr)_364px] lg:gap-6 xl:grid-cols-[minmax(0,1fr)_440px] xl:gap-8">
                        {/* Left column: gallery, details, description */}
                        <div className="order-2 min-w-0 lg:order-1">
                            <div
                                className="relative aspect-[16/9] w-full overflow-hidden rounded-2xl border border-[#262626] bg-neutral-900 lg:aspect-[16/10]"
                                {...touchHandlers}
                            >
                                <button
                                    type="button"
                                    className={`h-full w-full cursor-zoom-in ${focusRing}`}
                                    onClick={() => setLightbox(true)}
                                    aria-label="Open image viewer"
                                >
                                    <img
                                        src={images[index].medium_url || images[index].url || '/headPhones.jpg'}
                                        alt={product.title}
                                        className="h-full w-full object-cover"
                                    />
                                </button>
                                {product.is_featured && (
                                    <span className="bg-brand absolute top-4 left-4 rounded-full px-3 py-1 text-[13px] font-semibold text-white">
                                        Featured
                                    </span>
                                )}
                                {images.length > 1 && (
                                    <>
                                        <button
                                            type="button"
                                            onClick={prev}
                                            aria-label="Previous image"
                                            className={`absolute top-1/2 left-4 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-black/55 text-white transition hover:bg-black/80 ${focusRing}`}
                                        >
                                            <ChevronLeft className="h-5 w-5" />
                                        </button>
                                        <button
                                            type="button"
                                            onClick={next}
                                            aria-label="Next image"
                                            className={`absolute top-1/2 right-4 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-black/55 text-white transition hover:bg-black/80 ${focusRing}`}
                                        >
                                            <ChevronRight className="h-5 w-5" />
                                        </button>
                                    </>
                                )}
                                <span
                                    aria-label={`Photo ${index + 1} of ${images.length}`}
                                    className="absolute right-4 bottom-4 rounded-full bg-black/70 px-3 py-1 text-sm text-white tabular-nums backdrop-blur"
                                >
                                    {index + 1} / {images.length}
                                </span>
                            </div>

                            {images.length > 1 && (
                                <div
                                    className="mt-2.5 grid gap-2.5"
                                    style={{ gridTemplateColumns: `repeat(${Math.min(images.length, 6)}, minmax(0, 1fr))` }}
                                >
                                    {images.slice(0, 6).map((image, i) => (
                                        <button
                                            key={i}
                                            type="button"
                                            onClick={() => setIndex(i)}
                                            aria-label={`Show photo ${i + 1} of ${images.length}`}
                                            aria-current={i === index || undefined}
                                            className={`aspect-[3/2] overflow-hidden rounded-[10px] transition ${
                                                i === index ? 'ring-brand opacity-100 ring-2' : 'opacity-70 hover:opacity-100'
                                            } ${focusRing}`}
                                        >
                                            <img
                                                src={image.thumb_url || image.medium_url || image.url || '/headPhones.jpg'}
                                                alt=""
                                                className="h-full w-full object-cover"
                                            />
                                        </button>
                                    ))}
                                </div>
                            )}

                            <section className="mt-[30px]" aria-label="Details">
                                <h2 className="text-xl font-semibold tracking-tight">Details</h2>
                                <div className="mt-3.5 grid grid-cols-2 overflow-hidden rounded-2xl border border-[#262626] bg-[#0a0a0a]">
                                    {attributes.map(({ icon: Icon, label, value }, i) => {
                                        const lastRowStart = attributes.length - (attributes.length % 2 === 0 ? 2 : 1);
                                        return (
                                            <div
                                                key={label}
                                                className={`flex items-center gap-3 border-[#262626] px-[18px] py-[15px] ${
                                                    i % 2 === 0 && i < attributes.length - 1 ? 'border-r' : ''
                                                } ${i < lastRowStart ? 'border-b' : ''}`}
                                            >
                                                <span className="bg-brand/15 flex h-10 w-10 shrink-0 items-center justify-center rounded-[10px]">
                                                    <Icon className="text-brand h-5 w-5" aria-hidden />
                                                </span>
                                                <span className="min-w-0">
                                                    <span className="block text-[13px] text-neutral-400">{label}</span>
                                                    <span className="block truncate text-[15px] font-semibold text-white" title={value}>
                                                        {value}
                                                    </span>
                                                </span>
                                            </div>
                                        );
                                    })}
                                </div>
                            </section>

                            {product.description && (
                                <section className="mt-[30px]" aria-label="Description">
                                    <h2 className="text-xl font-semibold tracking-tight">Description</h2>
                                    <p className="mt-3 max-w-[78ch] text-base leading-[1.7] whitespace-pre-line text-neutral-200">
                                        {product.description}
                                    </p>
                                </section>
                            )}
                        </div>

                        {/* Right sticky summary/contact panel; first on tablet */}
                        <aside className="order-1 min-w-0 rounded-2xl border border-[#262626] bg-[#0a0a0a] lg:sticky lg:top-[78px] lg:order-2 lg:max-h-[calc(100vh-100px)] lg:overflow-y-auto">
                            <div className="px-[22px] py-5">
                                {/* Labelled stats */}
                                <div className="grid grid-cols-3 overflow-hidden rounded-xl border border-[#262626] bg-[#171717] text-center">
                                    <div className="min-w-0 px-2 py-3">
                                        <p className="flex items-center justify-center gap-1.5 text-[10.5px] font-semibold tracking-[0.04em] whitespace-nowrap text-neutral-400 uppercase xl:text-[11px] xl:tracking-[0.08em]">
                                            <Eye className="text-brand h-3.5 w-3.5 shrink-0" aria-hidden /> Seen
                                        </p>
                                        <p
                                            className="mt-1 truncate text-[13px] font-semibold tabular-nums xl:text-[13.5px]"
                                            title={`Seen ${product.views_count.toLocaleString('en-US')} times`}
                                        >
                                            {product.views_count.toLocaleString('en-US')} times
                                        </p>
                                    </div>
                                    <div className="min-w-0 border-x border-[#262626] px-2 py-3">
                                        <p className="flex items-center justify-center gap-1.5 text-[10.5px] font-semibold tracking-[0.04em] whitespace-nowrap text-neutral-400 uppercase xl:text-[11px] xl:tracking-[0.08em]">
                                            <Timer className="text-brand h-3.5 w-3.5 shrink-0" aria-hidden /> Expires in
                                        </p>
                                        <p className="mt-1 truncate text-[13px] font-semibold tabular-nums xl:text-[13.5px]" title={daysLeftLabel}>
                                            {daysLeftLabel}
                                        </p>
                                    </div>
                                    <div className="min-w-0 px-2 py-3">
                                        <p className="flex items-center justify-center gap-1.5 text-[10.5px] font-semibold tracking-[0.04em] whitespace-nowrap text-neutral-400 uppercase xl:text-[11px] xl:tracking-[0.08em]">
                                            <CalendarDays className="text-brand h-3.5 w-3.5 shrink-0" aria-hidden /> Posted
                                        </p>
                                        <p
                                            className="mt-1 truncate text-[13px] font-semibold xl:text-[13.5px]"
                                            title={product.posted_ago ? `Posted ${product.posted_ago}` : undefined}
                                        >
                                            {product.posted_ago || 'Posted'}
                                        </p>
                                    </div>
                                </div>

                                {/* Price + star */}
                                <div className="mt-5 flex items-start justify-between gap-3">
                                    <div className="min-w-0">
                                        <p className="text-brand text-[34px] leading-tight font-extrabold tracking-tight tabular-nums">
                                            {desktopPrice}
                                        </p>
                                        {(tenureLabel || product.negotiable) && (
                                            <p className="mt-1.5 flex flex-wrap items-center gap-2 text-[13px] text-neutral-400">
                                                {tenureLabel}
                                                {product.negotiable && (
                                                    <span className="border-brand rounded-full border px-2.5 py-0.5 text-xs font-medium text-white">
                                                        Negotiable
                                                    </span>
                                                )}
                                            </p>
                                        )}
                                    </div>
                                    <button
                                        type="button"
                                        onClick={toggleSaved}
                                        aria-label={saved ? 'Remove from watchlist' : 'Save to watchlist'}
                                        aria-pressed={saved}
                                        className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-neutral-800 transition hover:bg-neutral-900 ${focusRing}`}
                                    >
                                        <Star className={`h-6 w-6 ${saved ? 'fill-[#d90429] text-[#d90429]' : 'text-white'}`} />
                                    </button>
                                </div>

                                <h2 className="mt-4 text-[23px] leading-[1.3] font-semibold tracking-tight">{product.title}</h2>
                                {product.location && (
                                    <p className="mt-2 flex items-center gap-1.5 text-[14.5px] text-neutral-400">
                                        <MapPin className="text-brand h-4 w-4 shrink-0" aria-hidden />
                                        <span className="min-w-0">
                                            {product.location}
                                            {postedDateLabel && <span className="text-neutral-500"> · Posted {postedDateLabel}</span>}
                                        </span>
                                    </p>
                                )}

                                {/* Actions */}
                                <div className="mt-5">
                                    {product.is_owner ? (
                                        renderOwnerActions(true)
                                    ) : (
                                        <div className="grid grid-cols-2 gap-2.5 lg:grid-cols-1 xl:grid-cols-2">
                                            {phone ? (
                                                <a
                                                    href={`tel:${phone}`}
                                                    className={`bg-brand hover:bg-brand-hover flex h-14 items-center justify-center gap-2 rounded-xl px-2 text-center text-[14.5px] font-bold tracking-wide whitespace-nowrap text-white uppercase transition lg:h-[52px] xl:h-14 xl:text-[13px] xl:tracking-normal ${focusRing}`}
                                                >
                                                    <Phone className="h-5 w-5 shrink-0" /> Call Advertiser
                                                </a>
                                            ) : (
                                                <span
                                                    aria-disabled="true"
                                                    className="flex h-14 cursor-not-allowed items-center justify-center gap-2 rounded-xl bg-neutral-800 px-2 text-center text-[14.5px] font-bold tracking-wide whitespace-nowrap text-neutral-500 uppercase lg:h-[52px] xl:h-14 xl:text-[13px] xl:tracking-normal"
                                                >
                                                    <Phone className="h-5 w-5 shrink-0" /> Call Advertiser
                                                </span>
                                            )}
                                            {phone ? (
                                                <a
                                                    href={whatsappHref}
                                                    target="_blank"
                                                    rel="noreferrer"
                                                    className={`border-brand hover:bg-brand/10 flex h-14 items-center justify-center gap-2 rounded-xl border-2 bg-neutral-950 px-2 text-center text-[14.5px] font-bold tracking-wide whitespace-nowrap text-white uppercase transition lg:h-[52px] xl:h-14 xl:text-[13px] xl:tracking-normal ${focusRing}`}
                                                >
                                                    <MessageCircle className="text-brand h-5 w-5 shrink-0" /> Message Advertiser
                                                </a>
                                            ) : (
                                                <span
                                                    aria-disabled="true"
                                                    className="flex h-14 cursor-not-allowed items-center justify-center gap-2 rounded-xl border-2 border-neutral-800 bg-neutral-950 px-2 text-center text-[14.5px] font-bold tracking-wide whitespace-nowrap text-neutral-500 uppercase lg:h-[52px] xl:h-14 xl:text-[13px] xl:tracking-normal"
                                                >
                                                    <MessageCircle className="h-5 w-5 shrink-0" /> Message Advertiser
                                                </span>
                                            )}
                                            {!phone && (
                                                <p className="col-span-2 text-center text-xs text-neutral-500 lg:col-span-1 xl:col-span-2">
                                                    Seller phone is not available for this listing.
                                                </p>
                                            )}
                                        </div>
                                    )}
                                </div>

                                {/* Seller, safety, report */}
                                <div className="mt-6 border-t border-[#262626] pt-5">{renderSeller(true)}</div>
                                <p className="mt-5 flex gap-2.5 rounded-xl border border-[#262626] bg-[#171717] p-3.5 text-[13px] leading-relaxed text-neutral-400">
                                    <ShieldCheck className="text-brand mt-0.5 h-4 w-4 shrink-0" aria-hidden />
                                    Meet in a public place, check the item before paying, and never send money in advance.
                                </p>
                                {!product.is_owner && product.seller.id && <div className="mt-3">{renderReportSeller(true)}</div>}
                            </div>
                        </aside>
                    </div>

                    {renderModeration(true)}
                </div>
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
