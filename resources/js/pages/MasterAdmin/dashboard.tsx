import { StaffPageHeader, StatCard } from '@/components/staff-ui';
import MasterAppLayout from '@/layouts/master-app-layout';
import { Head, Link } from '@inertiajs/react';
import { ChartNoAxesCombined } from 'lucide-react';

interface Analytics {
    users: {
        total: number;
        by_role: { admin: number; moderator: number; user: number };
        suspended: number;
        deleted: number;
        new_7d: number;
        new_30d: number;
    };
    listings: {
        total: number;
        active: number;
        sold: number;
        hidden: number;
        removed: number;
        expired: number;
        featured: number;
        deleted: number;
        new_7d: number;
        new_30d: number;
    };
    reports: { total: number; open: number; reviewing: number; resolved: number; dismissed: number };
    watchlist_saves: number;
    archived_listings: number;
    top_categories: Array<{ category: string; listings_count: number }>;
}

/**
 * Admin dashboard with real platform counts. There is no
 * payment system, so there are no revenue or order numbers.
 */
export default function Dashboard({ analytics }: { analytics: Analytics }) {
    const { users, listings, reports } = analytics;

    return (
        <MasterAppLayout>
            <Head title="Admin dashboard" />
            <div className="w-full space-y-8 p-4 md:p-8">
                <StaffPageHeader
                    icon={ChartNoAxesCombined}
                    title="Admin dashboard"
                    subtitle="Real counts from the platform right now. No revenue numbers: ET COM has no payment system."
                />

                <section>
                    <h2 className="mb-3 text-lg font-semibold tracking-tight">People</h2>
                    <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
                        <StatCard label="Total users" value={users.total} hint={`${users.by_role.admin} admin, ${users.by_role.moderator} moderator, ${users.by_role.user} regular`} />
                        <StatCard label="New users, 7 days" value={users.new_7d} />
                        <StatCard label="New users, 30 days" value={users.new_30d} />
                        <StatCard label="Suspended" value={users.suspended} hint={`${users.deleted} deleted accounts`} />
                    </div>
                </section>

                <section>
                    <h2 className="mb-3 text-lg font-semibold tracking-tight">Listings</h2>
                    <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
                        <StatCard label="Active listings" value={listings.active} hint={`${listings.total} posted in total`} />
                        <StatCard label="New listings, 7 days" value={listings.new_7d} hint={`${listings.new_30d} in 30 days`} />
                        <StatCard label="Sold" value={listings.sold} hint={`${listings.featured} featured`} />
                        <StatCard label="Hidden or removed" value={listings.hidden + listings.removed} hint={`${listings.hidden} hidden, ${listings.removed} removed`} />
                        <StatCard label="Expired" value={listings.expired} hint={`${analytics.archived_listings} archived`} />
                        <StatCard label="Watchlist saves" value={analytics.watchlist_saves} />
                    </div>
                </section>

                <section>
                    <h2 className="mb-3 text-lg font-semibold tracking-tight">Reports</h2>
                    <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
                        <StatCard label="Open reports" value={reports.open} />
                        <StatCard label="Reviewing" value={reports.reviewing} />
                        <StatCard label="Resolved" value={reports.resolved} hint={`${reports.dismissed} dismissed`} />
                        <div className="border-border bg-card flex items-center rounded-2xl border p-4">
                            <Link href="/moderation" className="bg-brand hover:bg-brand-hover inline-flex min-h-11 items-center rounded-full px-5 text-sm font-semibold text-black transition">
                                Open moderation queue
                            </Link>
                        </div>
                    </div>
                </section>

                <section>
                    <h2 className="mb-3 text-lg font-semibold tracking-tight">Top categories by listings</h2>
                    <div className="border-border bg-card rounded-2xl border p-4">
                        {analytics.top_categories.length === 0 ? (
                            <p className="text-muted-foreground text-sm">No listings yet.</p>
                        ) : (
                            <ul className="divide-border divide-y">
                                {analytics.top_categories.map((row) => (
                                    <li key={row.category} className="flex items-center justify-between py-2.5 text-sm">
                                        <span className="font-medium">{row.category}</span>
                                        <span className="tabular-nums">{row.listings_count.toLocaleString()} listings</span>
                                    </li>
                                ))}
                            </ul>
                        )}
                    </div>
                </section>
            </div>
        </MasterAppLayout>
    );
}
