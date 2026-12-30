import { useConfirmDialog } from '@/components/confirm-dialog';
import { router } from '@inertiajs/react';
import { type LucideIcon } from 'lucide-react';
import { useState, type ReactNode } from 'react';

export function StaffPageHeader({ icon: Icon, title, subtitle }: { icon: LucideIcon; title: string; subtitle: string }) {
    return (
        <div className="flex items-center gap-3">
            <span className="bg-brand flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-white">
                <Icon className="h-5 w-5" />
            </span>
            <div>
                <h1 className="text-2xl font-bold tracking-tight">{title}</h1>
                <p className="text-muted-foreground text-sm">{subtitle}</p>
            </div>
        </div>
    );
}

export function StatCard({ label, value, hint }: { label: string; value: number | string; hint?: string }) {
    return (
        <div className="border-border bg-card rounded-2xl border p-4">
            <p className="text-muted-foreground text-[11px] font-semibold tracking-[0.14em] uppercase">{label}</p>
            <p className="mt-1 text-3xl font-bold tracking-tight tabular-nums">{typeof value === 'number' ? value.toLocaleString() : value}</p>
            {hint && <p className="text-muted-foreground mt-1 text-xs">{hint}</p>}
        </div>
    );
}

export function StatusBadge({ status }: { status: string }) {
    const styles: Record<string, string> = {
        open: 'bg-brand text-white',
        reviewing: 'bg-amber-200 text-amber-950 dark:bg-amber-900 dark:text-amber-100',
        resolved: 'bg-green-200 text-green-950 dark:bg-green-900 dark:text-green-100',
        dismissed: 'bg-muted text-muted-foreground',
        visible: 'bg-green-200 text-green-950 dark:bg-green-900 dark:text-green-100',
        hidden: 'bg-amber-200 text-amber-950 dark:bg-amber-900 dark:text-amber-100',
        removed: 'bg-red-200 text-red-950 dark:bg-red-900 dark:text-red-100',
        sold: 'bg-neutral-900 text-white dark:bg-white dark:text-black',
        featured: 'bg-brand text-white',
        suspended: 'bg-red-200 text-red-950 dark:bg-red-900 dark:text-red-100',
        admin: 'bg-brand text-white',
        moderator: 'bg-amber-200 text-amber-950 dark:bg-amber-900 dark:text-amber-100',
        user: 'bg-muted text-muted-foreground',
    };
    return (
        <span className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold capitalize ${styles[status] ?? 'bg-muted'}`}>{status}</span>
    );
}

/**
 * Action that needs a reason, as an expandable inline form.
 * The server requires the reason for hide, remove, warn and
 * suspend; this keeps that rule visible in the UI.
 */
export function ReasonAction({
    label,
    url,
    method = 'post',
    reasonRequired = true,
    confirmText,
    danger = false,
    children,
}: {
    label: string;
    url: string;
    method?: 'post' | 'patch';
    reasonRequired?: boolean;
    confirmText?: string;
    danger?: boolean;
    children?: ReactNode;
}) {
    const [reason, setReason] = useState('');
    const [open, setOpen] = useState(false);
    const { confirm } = useConfirmDialog();

    const submit = async () => {
        if (
            confirmText &&
            !(await confirm({
                title: `${label}?`,
                message: confirmText,
                confirmLabel: label,
                destructive: danger,
            }))
        ) {
            return;
        }
        router[method](url, { reason }, { preserveScroll: true, onSuccess: () => setOpen(false) });
    };

    if (!open) {
        return (
            <button
                type="button"
                onClick={() => setOpen(true)}
                className={`inline-flex min-h-9 items-center rounded-full border px-3 py-1.5 text-xs font-medium transition hover:bg-accent ${
                    danger ? 'border-destructive/40 text-destructive hover:bg-destructive/10' : ''
                }`}
            >
                {label}
            </button>
        );
    }

    return (
        <span className="flex w-full flex-col gap-2">
            {children}
            <textarea
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder={reasonRequired ? 'Reason (required)' : 'Reason (optional)'}
                rows={2}
                className="bg-background focus:ring-ring w-full min-w-48 rounded-xl border px-3 py-2 text-sm focus:ring-2 focus:outline-none"
            />
            <span className="flex gap-2">
                <button
                    type="button"
                    disabled={reasonRequired && reason.trim() === ''}
                    onClick={() => void submit()}
                    className="bg-brand hover:bg-brand-hover inline-flex min-h-9 items-center rounded-full px-4 py-1.5 text-xs font-semibold text-white transition disabled:opacity-50"
                >
                    Confirm {label.toLowerCase()}
                </button>
                <button type="button" onClick={() => setOpen(false)} className="inline-flex min-h-9 items-center rounded-full border px-3 py-1.5 text-xs font-medium hover:bg-accent">
                    Cancel
                </button>
            </span>
        </span>
    );
}

export const inputClass =
    'bg-background focus:ring-ring h-11 w-full rounded-xl border px-3 text-base focus:ring-2 focus:outline-none';
export const labelClass = 'text-muted-foreground text-[11px] font-semibold tracking-[0.14em] uppercase';
