import { type SharedData } from '@/types';
import { usePage } from '@inertiajs/react';
import { AlertTriangle, CheckCircle2, Megaphone, X, XCircle } from 'lucide-react';
import { useEffect, useState } from 'react';

/**
 * Suspension notice, flash messages and active announcements.
 * Shown at the top of every signed-in page so a suspended
 * account always sees why writes are blocked. Flash success
 * and error are brand styled toasts: dismissible, and they
 * stay long enough to read (8 seconds) before fading out.
 * The logout success toast rides this same flash (issue #88).
 */
export function AccountBanners() {
    const { props } = usePage<SharedData>();
    const user = props.auth.user;
    const flash = props.flash;
    const announcements = props.announcements ?? [];
    const [dismissed, setDismissed] = useState<string | null>(null);

    const flashKey = flash?.success ? `success:${flash.success}` : flash?.error ? `error:${flash.error}` : null;
    const showFlash = flashKey !== null && dismissed !== flashKey;

    useEffect(() => {
        if (!showFlash || !flashKey) return;
        const timer = setTimeout(() => setDismissed(flashKey), 8000);
        return () => clearTimeout(timer);
    }, [showFlash, flashKey]);

    if (!user?.is_suspended && !showFlash && announcements.length === 0) {
        return null;
    }

    return (
        <div className="space-y-2 px-4 pt-16 sm:px-6 md:pt-4">
            {user?.is_suspended && (
                <div role="alert" className="bg-brand flex items-start gap-3 rounded-2xl px-4 py-3 text-white">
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
            {showFlash && flash?.success && (
                <div role="status" className="flex items-start gap-3 rounded-2xl border border-neutral-800 bg-black px-4 py-3 text-sm text-white shadow-lg">
                    <CheckCircle2 className="text-brand mt-0.5 h-5 w-5 shrink-0" />
                    <p className="flex-1 font-medium">{flash.success}</p>
                    <button
                        type="button"
                        aria-label="Dismiss message"
                        onClick={() => setDismissed(flashKey)}
                        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-neutral-400 transition hover:bg-neutral-900 hover:text-white"
                    >
                        <X className="h-4 w-4" />
                    </button>
                </div>
            )}
            {showFlash && flash?.error && (
                <div role="alert" className="border-brand/60 flex items-start gap-3 rounded-2xl border bg-black px-4 py-3 text-sm text-white shadow-lg">
                    <XCircle className="text-brand mt-0.5 h-5 w-5 shrink-0" />
                    <p className="flex-1 font-medium">{flash.error}</p>
                    <button
                        type="button"
                        aria-label="Dismiss message"
                        onClick={() => setDismissed(flashKey)}
                        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-neutral-400 transition hover:bg-neutral-900 hover:text-white"
                    >
                        <X className="h-4 w-4" />
                    </button>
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
