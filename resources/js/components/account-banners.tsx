import { type SharedData } from '@/types';
import { usePage } from '@inertiajs/react';
import { AlertTriangle, CheckCircle2, Megaphone, XCircle } from 'lucide-react';

/**
 * Suspension notice, flash messages and active announcements.
 * Shown at the top of every signed-in page so a suspended
 * account always sees why writes are blocked.
 */
export function AccountBanners() {
    const { props } = usePage<SharedData>();
    const user = props.auth.user;
    const flash = props.flash;
    const announcements = props.announcements ?? [];

    if (!user?.is_suspended && !flash?.success && !flash?.error && announcements.length === 0) {
        return null;
    }

    return (
        <div className="space-y-2 px-4 pt-16 sm:px-6 md:pt-4">
            {user?.is_suspended && (
                <div role="alert" className="bg-brand flex items-start gap-3 rounded-2xl px-4 py-3 text-black">
                    <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" />
                    <div className="text-sm">
                        <p className="font-semibold">Your account is suspended.</p>
                        <p>
                            You can browse and use your watchlist, but posting, editing, reporting and profile changes are blocked.
                            {user.suspension_reason ? ` Reason: ${user.suspension_reason}` : ''}
                        </p>
                    </div>
                </div>
            )}
            {flash?.success && (
                <div role="status" className="border-border bg-card flex items-start gap-3 rounded-2xl border px-4 py-3 text-sm">
                    <CheckCircle2 className="text-brand-text mt-0.5 h-5 w-5 shrink-0" />
                    <p>{flash.success}</p>
                </div>
            )}
            {flash?.error && (
                <div role="alert" className="border-destructive/40 bg-card flex items-start gap-3 rounded-2xl border px-4 py-3 text-sm">
                    <XCircle className="text-destructive mt-0.5 h-5 w-5 shrink-0" />
                    <p>{flash.error}</p>
                </div>
            )}
            {announcements.map((announcement) => (
                <div key={announcement.id} className="border-border bg-card flex items-start gap-3 rounded-2xl border px-4 py-3 text-sm">
                    <Megaphone className="text-brand-text mt-0.5 h-5 w-5 shrink-0" />
                    <p>
                        <span className="font-semibold">{announcement.title}</span> {announcement.body}
                    </p>
                </div>
            ))}
        </div>
    );
}
