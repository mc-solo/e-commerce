import { ReasonAction, StaffPageHeader, StatCard, StatusBadge, inputClass } from '@/components/staff-ui';
import ModeratorAppLayout from '@/layouts/moderator-app-layout';
import { Head, Link, router } from '@inertiajs/react';
import { Search, ShieldAlert } from 'lucide-react';
import { useState } from 'react';

interface ReportRow {
    id: number;
    reason: string;
    details: string | null;
    status: string;
    resolution: string | null;
    created_at: string | null;
    reporter: { id: number; name: string | null } | null;
    product: { id: number; title: string; url: string; moderation_status: string } | null;
    reported_user: { id: number; name: string | null; role: string; is_suspended: boolean; warning_count: number } | null;
}

interface UserRow {
    id: number;
    name: string | null;
    email: string | null;
    phone_number: string | null;
    role: string;
    is_suspended: boolean;
    suspension_reason: string | null;
    warning_count: number;
    products_count: number;
}

interface Props {
    reports: { data: ReportRow[]; current_page: number; last_page: number; total: number; prev_page_url: string | null; next_page_url: string | null };
    status: string | null;
    users: UserRow[];
    q: string;
    moderated_listings: Array<{
        id: number;
        title: string;
        url: string;
        moderation_status: string;
        moderation_reason: string | null;
        moderated_at: string | null;
    }>;
    summary: { reports_open: number; reports_reviewing: number; users_suspended: number };
}

const fmt = (value: string | null) =>
    value ? new Date(value).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : '-';

function ReportReviewForm({ report }: { report: ReportRow }) {
    const [status, setStatus] = useState(report.status);
    const [resolution, setResolution] = useState(report.resolution ?? '');

    return (
        <div className="flex flex-wrap items-end gap-2">
            <label className="flex flex-col gap-1 text-xs font-medium">
                Status
                <select value={status} onChange={(e) => setStatus(e.target.value)} className="bg-background h-10 rounded-xl border px-3 text-sm">
                    <option value="open">Open</option>
                    <option value="reviewing">Reviewing</option>
                    <option value="resolved">Resolved</option>
                    <option value="dismissed">Dismissed</option>
                </select>
            </label>
            <label className="flex min-w-48 flex-1 flex-col gap-1 text-xs font-medium">
                Resolution note
                <input value={resolution} onChange={(e) => setResolution(e.target.value)} className="bg-background h-10 rounded-xl border px-3 text-sm" placeholder="What was decided" />
            </label>
            <button
                type="button"
                onClick={() => router.patch(`/moderation/reports/${report.id}`, { status, resolution }, { preserveScroll: true })}
                className="bg-brand hover:bg-brand-hover inline-flex min-h-10 items-center rounded-full px-4 text-sm font-semibold text-black transition"
            >
                Save review
            </button>
        </div>
    );
}

export default function ModerationQueue({ reports, status, users, q, moderated_listings, summary }: Props) {
    const [search, setSearch] = useState(q);

    return (
        <ModeratorAppLayout>
            <Head title="Moderation" />
            <div className="w-full space-y-8 p-4 md:p-8">
                <StaffPageHeader
                    icon={ShieldAlert}
                    title="Moderation queue"
                    subtitle="Review reports, hide or remove listings with a reason, warn or suspend regular users. Every action is audit-logged."
                />

                <div className="grid grid-cols-3 gap-3">
                    <StatCard label="Open reports" value={summary.reports_open} />
                    <StatCard label="Reviewing" value={summary.reports_reviewing} />
                    <StatCard label="Suspended users" value={summary.users_suspended} />
                </div>

                <section>
                    <div className="mb-3 flex flex-wrap items-center gap-2">
                        <h2 className="mr-2 text-lg font-semibold tracking-tight">Reports</h2>
                        {[null, 'open', 'reviewing', 'resolved', 'dismissed'].map((value) => (
                            <Link
                                key={value ?? 'all'}
                                href={value ? `/moderation?status=${value}` : '/moderation'}
                                className={`rounded-full border px-3 py-1.5 text-xs font-medium capitalize ${status === value ? 'bg-brand border-brand text-black' : 'hover:bg-accent'}`}
                            >
                                {value ?? 'All'}
                            </Link>
                        ))}
                    </div>

                    <div className="space-y-3">
                        {reports.data.length === 0 && (
                            <div className="border-border bg-card text-muted-foreground rounded-2xl border p-6 text-center text-sm">
                                No reports in this state.
                            </div>
                        )}
                        {reports.data.map((report) => (
                            <article key={report.id} className="border-border bg-card space-y-3 rounded-2xl border p-4">
                                <div className="flex flex-wrap items-center gap-2 text-sm">
                                    <StatusBadge status={report.status} />
                                    <span className="font-semibold">{report.reason}</span>
                                    <span className="text-muted-foreground">
                                        {fmt(report.created_at)}
                                        {report.reporter?.name ? ` · reported by ${report.reporter.name}` : ''}
                                    </span>
                                </div>
                                {report.details && <p className="text-muted-foreground text-sm">{report.details}</p>}
                                <p className="text-sm">
                                    {report.product ? (
                                        <>
                                            Listing:{' '}
                                            <Link href={report.product.url} className="font-medium hover:underline">
                                                {report.product.title}
                                            </Link>{' '}
                                            <StatusBadge status={report.product.moderation_status} />
                                        </>
                                    ) : (
                                        <>Seller report</>
                                    )}
                                    {report.reported_user && (
                                        <span className="text-muted-foreground">
                                            {' '}
                                            · Seller {report.reported_user.name ?? 'unknown'} ({report.reported_user.role})
                                            {report.reported_user.is_suspended ? ' · suspended' : ''}
                                            {report.reported_user.warning_count > 0 ? ` · ${report.reported_user.warning_count} warning(s)` : ''}
                                        </span>
                                    )}
                                </p>

                                <ReportReviewForm report={report} />

                                <div className="flex flex-wrap gap-2">
                                    {report.product && report.product.moderation_status === 'visible' && (
                                        <>
                                            <ReasonAction label="Hide listing" url={`/moderation/products/${report.product.id}/hide`} />
                                            <ReasonAction label="Remove listing" url={`/moderation/products/${report.product.id}/remove`} danger />
                                        </>
                                    )}
                                    {report.product && report.product.moderation_status !== 'visible' && (
                                        <ReasonAction label="Restore listing" url={`/moderation/products/${report.product.id}/restore`} reasonRequired={false} />
                                    )}
                                    {report.reported_user && report.reported_user.role === 'user' && !report.reported_user.is_suspended && (
                                        <>
                                            <ReasonAction label="Warn seller" url={`/moderation/users/${report.reported_user.id}/warn`} />
                                            <ReasonAction label="Suspend seller" url={`/moderation/users/${report.reported_user.id}/suspend`} danger />
                                        </>
                                    )}
                                    {report.reported_user?.is_suspended && (
                                        <button
                                            type="button"
                                            onClick={() => router.post(`/moderation/users/${report.reported_user!.id}/unsuspend`, {}, { preserveScroll: true })}
                                            className="inline-flex min-h-9 items-center rounded-full border px-3 py-1.5 text-xs font-medium hover:bg-accent"
                                        >
                                            Unsuspend seller
                                        </button>
                                    )}
                                </div>
                            </article>
                        ))}
                    </div>

                    <div className="text-muted-foreground mt-4 flex items-center justify-between text-sm">
                        <span>
                            {reports.total} report{reports.total === 1 ? '' : 's'}, page {reports.current_page} of {reports.last_page}
                        </span>
                        <span className="flex gap-2">
                            {reports.prev_page_url && (
                                <Link href={reports.prev_page_url} className="hover:bg-accent rounded-full border px-4 py-2 font-medium">
                                    Previous
                                </Link>
                            )}
                            {reports.next_page_url && (
                                <Link href={reports.next_page_url} className="hover:bg-accent rounded-full border px-4 py-2 font-medium">
                                    Next
                                </Link>
                            )}
                        </span>
                    </div>
                </section>

                <section>
                    <h2 className="mb-3 text-lg font-semibold tracking-tight">Users</h2>
                    <form
                        className="relative mb-4 max-w-md"
                        onSubmit={(e) => {
                            e.preventDefault();
                            router.get('/moderation', { q: search }, { preserveState: true, preserveScroll: true });
                        }}
                    >
                        <Search className="text-muted-foreground pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2" />
                        <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search name, email or phone" className={`${inputClass} rounded-full pl-10`} />
                    </form>
                    <div className="border-border bg-card overflow-x-auto rounded-2xl border">
                        <table className="w-full min-w-[760px] text-left text-sm">
                            <thead>
                                <tr className="border-border text-muted-foreground border-b text-[11px] tracking-[0.14em] uppercase">
                                    <th className="px-4 py-3 font-semibold">User</th>
                                    <th className="px-4 py-3 font-semibold">Role</th>
                                    <th className="px-4 py-3 font-semibold">Listings</th>
                                    <th className="px-4 py-3 font-semibold">State</th>
                                    <th className="px-4 py-3 font-semibold">Actions</th>
                                </tr>
                            </thead>
                            <tbody>
                                {users.length === 0 && (
                                    <tr>
                                        <td colSpan={5} className="text-muted-foreground px-4 py-8 text-center">
                                            No users match.
                                        </td>
                                    </tr>
                                )}
                                {users.map((user) => (
                                    <tr key={user.id} className="border-border/60 border-b align-top last:border-0">
                                        <td className="px-4 py-3">
                                            <p className="font-medium">{user.name ?? 'No name'}</p>
                                            <p className="text-muted-foreground text-xs">{[user.email, user.phone_number].filter(Boolean).join(' · ')}</p>
                                        </td>
                                        <td className="px-4 py-3">
                                            <StatusBadge status={user.role} />
                                        </td>
                                        <td className="px-4 py-3 tabular-nums">{user.products_count}</td>
                                        <td className="px-4 py-3">
                                            {user.is_suspended ? (
                                                <span>
                                                    <StatusBadge status="suspended" />
                                                    {user.suspension_reason && <span className="text-muted-foreground block text-xs">{user.suspension_reason}</span>}
                                                </span>
                                            ) : (
                                                <span className="text-muted-foreground">Active{user.warning_count > 0 ? ` · ${user.warning_count} warning(s)` : ''}</span>
                                            )}
                                        </td>
                                        <td className="px-4 py-3">
                                            <div className="flex flex-wrap gap-2">
                                                {user.role === 'user' && !user.is_suspended && (
                                                    <>
                                                        <ReasonAction label="Warn" url={`/moderation/users/${user.id}/warn`} />
                                                        <ReasonAction label="Suspend" url={`/moderation/users/${user.id}/suspend`} danger />
                                                    </>
                                                )}
                                                {user.is_suspended && (
                                                    <button
                                                        type="button"
                                                        onClick={() => router.post(`/moderation/users/${user.id}/unsuspend`, {}, { preserveScroll: true })}
                                                        className="inline-flex min-h-9 items-center rounded-full border px-3 py-1.5 text-xs font-medium hover:bg-accent"
                                                    >
                                                        Unsuspend
                                                    </button>
                                                )}
                                            </div>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </section>

                <section>
                    <h2 className="mb-3 text-lg font-semibold tracking-tight">Hidden and removed listings</h2>
                    <div className="border-border bg-card rounded-2xl border p-4">
                        {moderated_listings.length === 0 ? (
                            <p className="text-muted-foreground text-sm">No listings are hidden or removed right now.</p>
                        ) : (
                            <ul className="divide-border divide-y">
                                {moderated_listings.map((listing) => (
                                    <li key={listing.id} className="flex flex-wrap items-center gap-3 py-3 text-sm">
                                        <StatusBadge status={listing.moderation_status} />
                                        <Link href={listing.url} className="font-medium hover:underline">
                                            {listing.title}
                                        </Link>
                                        <span className="text-muted-foreground">
                                            {listing.moderation_reason ?? ''} {listing.moderated_at ? `· ${fmt(listing.moderated_at)}` : ''}
                                        </span>
                                        <span className="ml-auto">
                                            <ReasonAction label="Restore" url={`/moderation/products/${listing.id}/restore`} reasonRequired={false} />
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
