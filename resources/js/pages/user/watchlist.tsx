import { AppSidebarHeader } from '@/components/app-sidebar-header';
import { useConfirmDialog } from '@/components/confirm-dialog';
import AppLayout from '@/layouts/app-layout';
import { Head, Link, router } from '@inertiajs/react';
import { Star, Trash2 } from 'lucide-react';

interface WatchlistProduct {
    id: number;
    title: string;
    url: string;
    price: number;
    tenure: string | null;
    fuel_type: string | null;
    posted_at: string | null;
    image_url: string | null;
}

export default function Watchlist({ products }: { products: WatchlistProduct[] }) {
    const { confirm } = useConfirmDialog();

    const remove = async (p: WatchlistProduct) => {
        const ok = await confirm({
            title: 'Remove from watchlist?',
            message: `"${p.title}" will be removed from your saved listings.`,
            confirmLabel: 'Remove',
            destructive: true,
            icon: Trash2,
        });
        if (ok) router.post(`/products/${p.id}/watchlist`, {}, { preserveScroll: true });
    };

    return (
        <AppLayout>
            <AppSidebarHeader />
            <Head title="Watchlist" />
            <div className="mx-auto w-full max-w-5xl px-4 py-6 sm:px-6">
                <h1 className="text-2xl font-semibold tracking-tight">Watchlist</h1>
                <p className="text-muted-foreground mt-1 text-sm">Listings you saved from their detail page.</p>
                {products.length === 0 ? (
                    <div className="py-16 text-center">
                        <Star className="text-muted-foreground mx-auto h-10 w-10" strokeWidth={1.5} />
                        <p className="mt-4 text-lg font-semibold">Nothing saved yet</p>
                        <p className="text-muted-foreground mt-1 text-sm">Open a listing and tap the star to save it here.</p>
                        <Link href="/" className="bg-brand hover:bg-brand-hover mt-5 inline-flex min-h-11 items-center rounded-full px-6 text-sm font-semibold text-white transition">
                            Browse latest posts
                        </Link>
                    </div>
                ) : (
                    <ul className="mt-6 divide-y">
                        {products.map((p) => (
                            <li key={p.id} className="flex items-center gap-4 py-4">
                                <Link href={p.url} className="flex min-w-0 flex-1 items-center gap-4">
                                    <img src={p.image_url || '/headPhones.jpg'} alt="" className="h-16 w-16 shrink-0 rounded-xl object-cover" loading="lazy" />
                                    <span className="min-w-0">
                                        <span className="block truncate font-semibold">{p.title.length > 42 ? `${p.title.slice(0, 42).trimEnd()}…` : p.title}</span>
                                        {(p.tenure || p.fuel_type) && (
                                            <span className="text-muted-foreground block text-sm">
                                                {[p.tenure === 'rent' ? 'For rent' : p.tenure === 'sale' ? 'For sale' : null, p.fuel_type ? (p.fuel_type === 'ev' ? 'EV' : p.fuel_type) : null].filter(Boolean).join(' · ')}
                                            </span>
                                        )}
                                        <span className="text-brand-text block font-semibold tabular-nums">ETB {Number(p.price).toLocaleString('en-US')}</span>
                                    </span>
                                </Link>
                                <button
                                    type="button"
                                    aria-label={`Remove ${p.title} from watchlist`}
                                    onClick={() => void remove(p)}
                                    className="hover:bg-accent flex h-11 w-11 shrink-0 items-center justify-center rounded-full transition"
                                >
                                    <Trash2 className="h-5 w-5" strokeWidth={1.75} />
                                </button>
                            </li>
                        ))}
                    </ul>
                )}
            </div>
        </AppLayout>
    );
}
