import { StaffPageHeader } from '@/components/staff-ui';
import MasterAppLayout from '@/layouts/master-app-layout';
import { Head, Link, router } from '@inertiajs/react';
import { ScrollText } from 'lucide-react';

interface LogRow {
    id: number;
    actor_name: string | null;
    actor_id: number | null;
    action: string;
    subject_type: string | null;
    subject_id: number | null;
    reason: string | null;
    metadata: Record<string, unknown> | null;
    created_at: string | null;
}

interface Props {
    logs: { data: LogRow[]; current_page: number; last_page: number; total: number; prev_page_url: string | null; next_page_url: string | null };
    action: string;
    actions: string[];
}

const fmt = (value: string | null) =>
    value ? new Date(value).toLocaleString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '-';

/** Admin audit log: every moderation and admin action. */
export default function AuditLogs({ logs, action, actions }: Props) {
    return (
        <MasterAppLayout>
            <Head title="Audit log" />
            <div className="w-full space-y-6 p-4 md:p-8">
                <StaffPageHeader icon={ScrollText} title="Audit log" subtitle="Every moderation and admin action, who did it, and the reason given." />

                <label className="flex max-w-sm flex-col gap-1.5 text-sm font-medium">
                    Filter by action
                    <select
                        value={action}
                        onChange={(e) => router.get('/admin/audit-logs', e.target.value ? { action: e.target.value } : {}, { preserveState: true })}
                        className="bg-background h-11 rounded-xl border px-3 text-base"
                    >
                        <option value="">All actions</option>
                        {actions.map((value) => (
                            <option key={value} value={value}>
                                {value}
                            </option>
                        ))}
                    </select>
                </label>

                <div className="border-border bg-card overflow-x-auto rounded-2xl border">
                    <table className="w-full min-w-[860px] text-left text-sm">
                        <thead>
                            <tr className="border-border text-muted-foreground border-b text-[11px] tracking-[0.14em] uppercase">
                                <th className="px-4 py-3 font-semibold">When</th>
                                <th className="px-4 py-3 font-semibold">Actor</th>
                                <th className="px-4 py-3 font-semibold">Action</th>
                                <th className="px-4 py-3 font-semibold">Subject</th>
                                <th className="px-4 py-3 font-semibold">Reason</th>
                            </tr>
                        </thead>
                        <tbody>
                            {logs.data.length === 0 && (
                                <tr>
                                    <td colSpan={5} className="text-muted-foreground px-4 py-8 text-center">
                                        No audit entries yet.
                                    </td>
                                </tr>
                            )}
                            {logs.data.map((log) => (
                                <tr key={log.id} className="border-border/60 border-b align-top last:border-0">
                                    <td className="px-4 py-3 whitespace-nowrap">{fmt(log.created_at)}</td>
                                    <td className="px-4 py-3">{log.actor_name ?? (log.actor_id ? `User ${log.actor_id}` : 'System')}</td>
                                    <td className="px-4 py-3 font-mono text-xs">{log.action}</td>
                                    <td className="px-4 py-3">
                                        {log.subject_type ? `${log.subject_type} ${log.subject_id ?? ''}` : '-'}
                                        {log.metadata && (
                                            <span className="text-muted-foreground block max-w-64 truncate text-xs">{JSON.stringify(log.metadata)}</span>
                                        )}
                                    </td>
                                    <td className="text-muted-foreground max-w-72 px-4 py-3">{log.reason ?? '-'}</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>

                <div className="text-muted-foreground flex items-center justify-between text-sm">
                    <span>
                        {logs.total} entries, page {logs.current_page} of {logs.last_page}
                    </span>
                    <span className="flex gap-2">
                        {logs.prev_page_url && (
                            <Link href={logs.prev_page_url} className="hover:bg-accent rounded-full border px-4 py-2 font-medium">
                                Previous
                            </Link>
                        )}
                        {logs.next_page_url && (
                            <Link href={logs.next_page_url} className="hover:bg-accent rounded-full border px-4 py-2 font-medium">
                                Next
                            </Link>
                        )}
                    </span>
                </div>
            </div>
        </MasterAppLayout>
    );
}
