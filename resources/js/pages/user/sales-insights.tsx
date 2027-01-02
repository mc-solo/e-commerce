import { AppSidebarHeader } from '@/components/app-sidebar-header';
import { useConfirmDialog } from '@/components/confirm-dialog';
import { ListingImage } from '@/components/listing-image';
import { StatCard, StatusBadge } from '@/components/staff-ui';
import AppLayout from '@/layouts/app-layout';
import { Head, Link, router } from '@inertiajs/react';
import { CheckCircle2, Star, Pencil, Trash2 } from 'lucide-react';

interface OwnListing {
    id: number;
    slug: string | null;
    url: string;
    title: string;
    price: number;
    created_at: string | null;
    expires_at: string | null;
    days_remaining: number | null;
    is_sold: boolean;
    sold_at: string | null;
    is_featured: boolean;
    moderation_status: string;
    moderation_reason: string | null;
    watchlist_saves: number;
    image_url: string | null;
}

interface Props {
    item_data: {
        items: {
            data: OwnListing[];
            current_page: number;
            last_page: number;
            total: number;
            prev_page_url: string | null;
            next_page_url: string | null;
        };
        total_items_posted_so_far: number;
    };
    metrics: {
        active: number;
        sold: number;
        hidden: number;
        removed: number;
        watchlist_saves_received: number;
        reports_on_own_listings: number;
        total_posted_so_far: number;
    };
    auth: { user: { name: string | null } };
}

const fmt = (value: string | null) =>
    value ? new Date(value).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : '-';

/**
 * Own listings with real metrics: active and sold counts,
 * watchlist saves received, reports on own listings. No
 * revenue numbers, ET COM has no payment system.
 */
export default function SalesInsights({ item_data, metrics, auth }: Props) {
    const items = item_data.items;
    const { confirm } = useConfirmDialog();

    return (
        <AppLayout>
            <Head title="Sales insights" />
            <AppSidebarHeader />
            <div className="flex h-full flex-1 flex-col gap-6 p-4 md:p-6">
                <div>
                    <h1 className="text-2xl font-bold tracking-tight">Sales insights</h1>
                    <p className="text-muted-foreground text-sm">Your listings and how buyers respond to them.</p>
                </div>

                <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
                    <StatCard label="Active listings" value={metrics.active} />
                    <StatCard label="Sold" value={metrics.sold} />
                    <StatCard label="Watchlist saves received" value={metrics.watchlist_saves_received} />
                    <StatCard label="Posted so far" value={metrics.total_posted_so_far} hint={metrics.reports_on_own_listings > 0 ? `${metrics.reports_on_own_listings} report(s) on your listings` : undefined} />
                </div>

                {(metrics.hidden > 0 || metrics.removed > 0) && (
                    <div role="alert" className="border-border bg-card rounded-2xl border px-4 py-3 text-sm">
                        {metrics.hidden > 0 && <p>{metrics.hidden} of your listings are hidden by moderation and do not show in browse.</p>}
                        {metrics.removed > 0 && <p>{metrics.removed} of your listings were removed by moderation.</p>}
                    </div>
                )}

                <section className="border-border bg-card rounded-2xl border p-4 md:p-6">
                    <h2 className="mb-4 text-lg font-semibold tracking-tight">Your listings</h2>
                    {items.data.length === 0 ? (
                        <div className="py-10 text-center">
                            <p className="text-muted-foreground text-lg">Dear {auth.user.name || 'seller'}, you currently have no listings.</p>
                            <Link
                                href="/products/create"
                                className="bg-brand hover:bg-brand-hover mt-5 inline-flex min-h-11 items-center rounded-full px-6 text-sm font-semibold text-white transition"
                            >
                                Post your first listing
                            </Link>
                        </div>
                    ) : (
                        <ul className="divide-border divide-y">
                            {items.data.map((item) => (
                                <li key={item.id} className="flex flex-wrap items-center gap-4 py-4">
                                    {item.image_url && <ListingImage src={item.image_url} alt="" className="h-16 w-16 shrink-0 rounded-xl object-cover" loading="lazy" />}
                                    <div className="min-w-52 flex-1">
                                        <p className="flex flex-wrap items-center gap-2">
                                            <Link href={item.url} className="font-semibold hover:underline">
                                                {item.title}
                                            </Link>
                                            {item.is_sold && <StatusBadge status="sold" />}
                                            {item.is_featured && <StatusBadge status="featured" />}
                                            {item.moderation_status !== 'visible' && <StatusBadge status={item.moderation_status} />}
                                        </p>
                                        <p className="text-muted-foreground mt-1 text-sm">
                                            ETB {item.price.toLocaleString()} · Posted {fmt(item.created_at)}
                                            {item.is_sold
                                                ? ` · Sold ${fmt(item.sold_at)}`
                                                : item.days_remaining !== null
                                                  ? ` · ${item.days_remaining} day${item.days_remaining === 1 ? '' : 's'} left`
                                                  : ''}
                                        </p>
                                        {item.moderation_status !== 'visible' && item.moderation_reason && (
                                            <p className="text-muted-foreground mt-1 text-sm">Moderation reason: {item.moderation_reason}</p>
                                        )}
                                        <p className="text-muted-foreground mt-1 flex items-center gap-1.5 text-sm">
                                            <Star className="h-4 w-4" /> {item.watchlist_saves} watchlist save{item.watchlist_saves === 1 ? '' : 's'}
                                        </p>
                                    </div>
                                    <div className="flex flex-wrap gap-2">
                                        {!item.is_sold && (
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
                                                        router.post(`/products/${item.slug || item.id}/mark-sold`, {}, { preserveScroll: true });
                                                    }
                                                }}
                                                className="bg-brand hover:bg-brand-hover inline-flex min-h-10 items-center gap-1.5 rounded-full px-4 text-xs font-semibold text-white transition"
                                            >
                                                <CheckCircle2 className="h-4 w-4" /> Mark sold
                                            </button>
                                        )}
                                        <Link
                                            href={`/products/${item.slug || item.id}/edit`}
                                            className="hover:bg-accent inline-flex min-h-10 items-center gap-1.5 rounded-full border px-4 text-xs font-medium"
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
                                                    router.delete(`/products/${item.slug || item.id}`, { preserveScroll: true });
                                                }
                                            }}
                                            className="border-destructive/40 text-destructive hover:bg-destructive/10 inline-flex min-h-10 items-center gap-1.5 rounded-full border px-4 text-xs font-medium"
                                        >
                                            <Trash2 className="h-4 w-4" /> Delete
                                        </button>
                                    </div>
                                </li>
                            ))}
                        </ul>
                    )}

                    {items.last_page > 1 && (
                        <div className="text-muted-foreground mt-4 flex items-center justify-between text-sm">
                            <span>
                                Page {items.current_page} of {items.last_page}
                            </span>
                            <span className="flex gap-2">
                                {items.prev_page_url && (
                                    <Link href={items.prev_page_url} className="hover:bg-accent rounded-full border px-4 py-2 font-medium">
                                        Previous
                                    </Link>
                                )}
                                {items.next_page_url && (
                                    <Link href={items.next_page_url} className="hover:bg-accent rounded-full border px-4 py-2 font-medium">
                                        Next
                                    </Link>
                                )}
                            </span>
                        </div>
                    )}
                </section>
            </div>
        </AppLayout>
    );
}
