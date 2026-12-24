import { StaffPageHeader, StatCard, StatusBadge } from '@/components/staff-ui';
import ModeratorAppLayout from '@/layouts/moderator-app-layout';
import { Head, Link } from '@inertiajs/react';
import { ShieldAlert } from 'lucide-react';

interface QueueSummary {
    reports_open: number;
    reports_reviewing: number;
    reports_resolved: number;
    listings_hidden: number;
    listings_removed: number;
    users_suspended: number;
    archived_listings: number;
}

interface RecentReport {
    id: number;
    reason: string;
    status: string;
    created_at: string | null;
    reporter: { id: number; name: string | null } | null;
    product: { id: number; title: string; url: string } | null;
    reported_user: { id: number; name: string | null } | null;
}

/** Moderator dashboard: real queue counts, no mock data. */
export default function Dashboard({ queue, recent_reports }: { queue: QueueSummary; recent_reports: RecentReport[] }) {
    return (
        <ModeratorAppLayout>
            <Head title="Moderator dashboard" />
            <div className="w-full space-y-8 p-4 md:p-8">
                <StaffPageHeader icon={ShieldAlert} title="Moderator dashboard" subtitle="Reports waiting for review and current moderation state." />

                <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
                    <StatCard label="Open reports" value={queue.reports_open} />
                    <StatCard label="Reviewing" value={queue.reports_reviewing} />
                    <StatCard label="Resolved" value={queue.reports_resolved} />
                    <StatCard label="Suspended users" value={queue.users_suspended} />
                    <StatCard label="Hidden listings" value={queue.listings_hidden} />
                    <StatCard label="Removed listings" value={queue.listings_removed} />
                    <StatCard label="Archived ads" value={queue.archived_listings} hint="Metadata only, no poster contact" />
                    <div className="border-border bg-card flex items-center rounded-2xl border p-4">
                        <Link href="/moderation" className="bg-brand hover:bg-brand-hover inline-flex min-h-11 items-center rounded-full px-5 text-sm font-semibold text-black transition">
                            Open moderation queue
                        </Link>
                    </div>
                </div>

                <section>
                    <h2 className="mb-3 text-lg font-semibold tracking-tight">Latest reports to review</h2>
                    <div className="border-border bg-card rounded-2xl border p-4">
                        {recent_reports.length === 0 ? (
                            <p className="text-muted-foreground text-sm">Nothing waiting. The queue is clear.</p>
                        ) : (
                            <ul className="divide-border divide-y">
                                {recent_reports.map((report) => (
                                    <li key={report.id} className="flex flex-wrap items-center gap-3 py-3 text-sm">
                                        <StatusBadge status={report.status} />
                                        <span className="font-medium">{report.reason}</span>
                                        <span className="text-muted-foreground">
                                            {report.product ? (
                                                <Link href={report.product.url} className="hover:underline">
                                                    {report.product.title}
                                                </Link>
                                            ) : (
                                                <>Seller: {report.reported_user?.name ?? 'unknown'}</>
                                            )}
                                            {report.reporter?.name ? ` · reported by ${report.reporter.name}` : ''}
                                        </span>
                                    </li>
                                ))}
                            </ul>
                        )}
                    </div>
                </section>
            </div>
        </ModeratorAppLayout>
    );
}
