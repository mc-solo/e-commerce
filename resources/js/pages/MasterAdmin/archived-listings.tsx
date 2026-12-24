import MasterAppLayout from '@/layouts/master-app-layout';
import { Head, Link, router } from '@inertiajs/react';
import { Archive, Search } from 'lucide-react';
import { useState } from 'react';

interface ArchivedListing {
    id: number;
    public_id: string | null;
    slug: string | null;
    poster_name: string | null;
    poster_phone: string | null;
    poster_email: string | null;
    poster_telegram_username: string | null;
    title: string;
    category_name: string | null;
    subcategory_name: string | null;
    brand: string | null;
    price: string | number | null;
    negotiable: boolean;
    condition: string | null;
    location: string | null;
    description: string | null;
    posted_at: string | null;
    expired_at: string | null;
    removed_at: string | null;
}

interface Props {
    archived: {
        data: ArchivedListing[];
        current_page: number;
        last_page: number;
        per_page: number;
        total: number;
        prev_page_url: string | null;
        next_page_url: string | null;
    };
    q: string;
    can_view_contact: boolean;
}

const fmt = (value: string | null) =>
    value ? new Date(value).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : '-';

export default function ArchivedListings({ archived, q, can_view_contact }: Props) {
    const [search, setSearch] = useState(q);

    return (
        <MasterAppLayout>
            <Head title="Archived ads" />
            <div className="w-full p-4 md:p-8">
                <div className="flex items-center gap-3">
                    <span className="bg-brand flex h-10 w-10 items-center justify-center rounded-xl text-black">
                        <Archive className="h-5 w-5" />
                    </span>
                    <div>
                        <h1 className="text-2xl font-bold tracking-tight">Archived ads</h1>
                        <p className="text-muted-foreground text-sm">
                            Text metadata only. Ads and their photos are removed from the platform after 30 days.
                            {can_view_contact
                                ? ' Poster contact details are visible to admins.'
                                : ' Poster contact details are hidden for moderators.'}
                        </p>
                    </div>
                </div>

                <form
                    className="relative mt-6 max-w-md"
                    onSubmit={(e) => {
                        e.preventDefault();
                        router.get('/archived-listings', { q: search }, { preserveState: true });
                    }}
                >
                    <Search className="text-muted-foreground pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2" />
                    <input
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        placeholder={can_view_contact ? 'Search title, poster, phone, code' : 'Search title, poster, code'}
                        className="bg-background focus:ring-ring h-11 w-full rounded-full border pr-4 pl-10 text-base focus:ring-2 focus:outline-none"
                    />
                </form>

                <div className="border-border bg-card mt-6 overflow-x-auto rounded-2xl border">
                    <table className="w-full min-w-[980px] text-left text-sm">
                        <thead>
                            <tr className="border-border text-muted-foreground border-b text-[11px] tracking-[0.14em] uppercase">
                                <th className="px-4 py-3 font-semibold">Ad</th>
                                <th className="px-4 py-3 font-semibold">Posted by</th>
                                <th className="px-4 py-3 font-semibold">Category</th>
                                <th className="px-4 py-3 font-semibold">Price</th>
                                <th className="px-4 py-3 font-semibold">Location</th>
                                <th className="px-4 py-3 font-semibold">Posted</th>
                                <th className="px-4 py-3 font-semibold">Removed</th>
                                <th className="px-4 py-3 font-semibold">Details</th>
                            </tr>
                        </thead>
                        <tbody>
                            {archived.data.length === 0 && (
                                <tr>
                                    <td colSpan={8} className="text-muted-foreground px-4 py-10 text-center">
                                        No archived ads yet. Ads removed after 30 days will appear here as text only.
                                    </td>
                                </tr>
                            )}
                            {archived.data.map((row) => (
                                <tr key={row.id} className="border-border/60 hover:bg-muted/40 border-b align-top last:border-0">
                                    <td className="px-4 py-3">
                                        <p className="font-medium">{row.title}</p>
                                        <p className="text-muted-foreground text-xs">
                                            {[row.brand, row.condition, row.public_id].filter(Boolean).join(' · ')}
                                        </p>
                                    </td>
                                    <td className="px-4 py-3">
                                        <p className="font-medium">{row.poster_name ?? '-'}</p>
                                        {can_view_contact ? (
                                            <p className="text-muted-foreground text-xs">
                                                {[row.poster_phone, row.poster_email, row.poster_telegram_username ? `@${row.poster_telegram_username}` : null]
                                                    .filter(Boolean)
                                                    .join(' · ') || '-'}
                                            </p>
                                        ) : (
                                            <p className="text-muted-foreground text-xs">Contact hidden</p>
                                        )}
                                    </td>
                                    <td className="px-4 py-3">{[row.category_name, row.subcategory_name].filter(Boolean).join(' / ') || '-'}</td>
                                    <td className="px-4 py-3 whitespace-nowrap">
                                        {row.price !== null ? `ETB ${Number(row.price).toLocaleString()}` : '-'}
                                        {row.negotiable && <span className="text-muted-foreground block text-xs">Negotiable</span>}
                                    </td>
                                    <td className="px-4 py-3">{row.location ?? '-'}</td>
                                    <td className="px-4 py-3 whitespace-nowrap">{fmt(row.posted_at)}</td>
                                    <td className="px-4 py-3 whitespace-nowrap">{fmt(row.removed_at)}</td>
                                    <td className="text-muted-foreground max-w-[260px] px-4 py-3">
                                        <span className="line-clamp-3">{row.description || '-'}</span>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>

                <div className="text-muted-foreground mt-4 flex items-center justify-between text-sm">
                    <span>
                        {archived.total} archived ad{archived.total === 1 ? '' : 's'}, page {archived.current_page} of {archived.last_page}
                    </span>
                    <span className="flex gap-2">
                        {archived.prev_page_url && (
                            <Link href={archived.prev_page_url} className="hover:bg-accent rounded-full border px-4 py-2 font-medium">
                                Previous
                            </Link>
                        )}
                        {archived.next_page_url && (
                            <Link href={archived.next_page_url} className="hover:bg-accent rounded-full border px-4 py-2 font-medium">
                                Next
                            </Link>
                        )}
                    </span>
                </div>
            </div>
        </MasterAppLayout>
    );
}
