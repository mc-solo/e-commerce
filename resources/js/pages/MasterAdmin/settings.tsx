import { useConfirmDialog } from '@/components/confirm-dialog';
import { StaffPageHeader, StatusBadge, inputClass, labelClass } from '@/components/staff-ui';
import MasterAppLayout from '@/layouts/master-app-layout';
import { Head, Link, router, useForm } from '@inertiajs/react';
import { Megaphone, SlidersHorizontal, Star, Trash2 } from 'lucide-react';
import { useState } from 'react';

interface AnnouncementRow {
    id: number;
    title: string;
    body: string;
    is_active: boolean;
    starts_at: string | null;
    ends_at: string | null;
}

interface ListingRow {
    id: number;
    title: string;
    url: string;
    price: number;
    is_featured: boolean;
    moderation_status: string;
    is_sold: boolean;
}

interface Props {
    settings: Record<string, unknown>;
    announcements: AnnouncementRow[];
    listings: ListingRow[];
}

const KNOWN_SETTINGS: Array<{ key: string; label: string; hint: string }> = [
    { key: 'site.notice', label: 'Site notice', hint: 'Short text shown to the team in settings. Announcements below are the public banner.' },
    { key: 'support.email', label: 'Support email', hint: 'Contact address for marketplace support.' },
    { key: 'support.phone', label: 'Support phone', hint: 'Contact phone for marketplace support.' },
];

/**
 * Admin platform settings, announcements and featured listings.
 * Settings are stored as key and value pairs; announcements
 * show as a banner while active; featured listings sort first
 * in browse.
 */
export default function AdminSettings({ settings, announcements, listings }: Props) {
    const { confirm } = useConfirmDialog();
    const [values, setValues] = useState<Record<string, string>>(() => {
        const initial: Record<string, string> = {};
        for (const item of KNOWN_SETTINGS) {
            initial[item.key] = typeof settings[item.key] === 'string' ? (settings[item.key] as string) : '';
        }
        return initial;
    });
    const [customKey, setCustomKey] = useState('');
    const [customValue, setCustomValue] = useState('');

    const announcementForm = useForm<{ title: string; body: string; is_active: boolean }>({ title: '', body: '', is_active: true });

    const saveSettings = (e: React.FormEvent) => {
        e.preventDefault();
        const payload: Record<string, string> = { ...values };
        if (customKey.trim() !== '') {
            payload[customKey.trim()] = customValue;
        }
        router.put('/admin/settings', { settings: payload }, { preserveScroll: true });
    };

    const otherSettings = Object.entries(settings).filter(([key]) => !KNOWN_SETTINGS.some((item) => item.key === key));

    return (
        <MasterAppLayout>
            <Head title="Platform settings" />
            <div className="w-full space-y-8 p-4 md:p-8">
                <StaffPageHeader icon={SlidersHorizontal} title="Platform settings" subtitle="Settings, public announcements and featured listings." />

                <section className="border-border bg-card rounded-2xl border p-4 md:p-6">
                    <h2 className="text-lg font-semibold tracking-tight">Settings</h2>
                    <form onSubmit={saveSettings} className="mt-4 grid gap-4 sm:grid-cols-2">
                        {KNOWN_SETTINGS.map((item) => (
                            <label key={item.key} className="flex flex-col gap-1.5">
                                <span className={labelClass}>{item.label}</span>
                                <input value={values[item.key]} onChange={(e) => setValues({ ...values, [item.key]: e.target.value })} className={inputClass} />
                                <span className="text-muted-foreground text-xs">
                                    {item.key} · {item.hint}
                                </span>
                            </label>
                        ))}
                        <label className="flex flex-col gap-1.5">
                            <span className={labelClass}>Custom key</span>
                            <input value={customKey} onChange={(e) => setCustomKey(e.target.value)} placeholder="example.key" className={inputClass} />
                        </label>
                        <label className="flex flex-col gap-1.5">
                            <span className={labelClass}>Custom value</span>
                            <input value={customValue} onChange={(e) => setCustomValue(e.target.value)} className={inputClass} />
                        </label>
                        <div>
                            <button type="submit" className="bg-brand hover:bg-brand-hover inline-flex min-h-11 items-center rounded-full px-6 text-sm font-semibold text-white transition">
                                Save settings
                            </button>
                        </div>
                    </form>
                    {otherSettings.length > 0 && (
                        <div className="border-border mt-6 border-t pt-4">
                            <p className={labelClass}>Other stored settings</p>
                            <ul className="mt-2 space-y-1 text-sm">
                                {otherSettings.map(([key, value]) => (
                                    <li key={key} className="flex flex-wrap gap-2">
                                        <span className="font-mono text-xs">{key}</span>
                                        <span className="text-muted-foreground">{typeof value === 'string' ? value : JSON.stringify(value)}</span>
                                    </li>
                                ))}
                            </ul>
                        </div>
                    )}
                </section>

                <section className="border-border bg-card rounded-2xl border p-4 md:p-6">
                    <h2 className="flex items-center gap-2 text-lg font-semibold tracking-tight">
                        <Megaphone className="text-brand-text h-5 w-5" /> Announcements
                    </h2>
                    <p className="text-muted-foreground mt-1 text-sm">Active announcements show as a banner on signed-in pages and through the public API.</p>

                    <form
                        className="mt-4 grid gap-4 sm:grid-cols-2"
                        onSubmit={(e) => {
                            e.preventDefault();
                            announcementForm.post('/admin/announcements', {
                                preserveScroll: true,
                                onSuccess: () => announcementForm.reset(),
                            });
                        }}
                    >
                        <label className="flex flex-col gap-1.5">
                            <span className={labelClass}>Title</span>
                            <input
                                value={announcementForm.data.title}
                                onChange={(e) => announcementForm.setData('title', e.target.value)}
                                required
                                className={inputClass}
                            />
                            {announcementForm.errors.title && <span className="text-destructive text-xs">{announcementForm.errors.title}</span>}
                        </label>
                        <label className="flex flex-col gap-1.5">
                            <span className={labelClass}>Body</span>
                            <input value={announcementForm.data.body} onChange={(e) => announcementForm.setData('body', e.target.value)} required className={inputClass} />
                            {announcementForm.errors.body && <span className="text-destructive text-xs">{announcementForm.errors.body}</span>}
                        </label>
                        <label className="flex items-center gap-2 text-sm font-medium">
                            <input
                                type="checkbox"
                                checked={announcementForm.data.is_active}
                                onChange={(e) => announcementForm.setData('is_active', e.target.checked)}
                                className="h-5 w-5"
                            />
                            Active now
                        </label>
                        <div>
                            <button
                                type="submit"
                                disabled={announcementForm.processing}
                                className="bg-brand hover:bg-brand-hover inline-flex min-h-11 items-center rounded-full px-6 text-sm font-semibold text-white transition disabled:opacity-60"
                            >
                                Publish announcement
                            </button>
                        </div>
                    </form>

                    <ul className="divide-border mt-6 divide-y">
                        {announcements.length === 0 && <li className="text-muted-foreground py-4 text-sm">No announcements yet.</li>}
                        {announcements.map((announcement) => (
                            <li key={announcement.id} className="flex flex-wrap items-center gap-3 py-3 text-sm">
                                <StatusBadge status={announcement.is_active ? 'visible' : 'dismissed'} />
                                <span className="font-medium">{announcement.title}</span>
                                <span className="text-muted-foreground">{announcement.body}</span>
                                <span className="ml-auto flex gap-2">
                                    <button
                                        type="button"
                                        onClick={() =>
                                            router.patch(
                                                `/admin/announcements/${announcement.id}`,
                                                { is_active: !announcement.is_active },
                                                { preserveScroll: true },
                                            )
                                        }
                                        className="hover:bg-accent inline-flex min-h-9 items-center rounded-full border px-3 py-1.5 text-xs font-medium"
                                    >
                                        {announcement.is_active ? 'Deactivate' : 'Activate'}
                                    </button>
                                    <button
                                        type="button"
                                        aria-label={`Delete announcement ${announcement.title}`}
                                        onClick={async () => {
                                            if (
                                                await confirm({
                                                    title: 'Delete this announcement?',
                                                    message: announcement.title,
                                                    confirmLabel: 'Delete',
                                                    destructive: true,
                                                    icon: Trash2,
                                                })
                                            ) {
                                                router.delete(`/admin/announcements/${announcement.id}`, { preserveScroll: true });
                                            }
                                        }}
                                        className="border-destructive/40 text-destructive hover:bg-destructive/10 inline-flex h-9 w-9 items-center justify-center rounded-full border"
                                    >
                                        <Trash2 className="h-4 w-4" />
                                    </button>
                                </span>
                            </li>
                        ))}
                    </ul>
                </section>

                <section className="border-border bg-card rounded-2xl border p-4 md:p-6">
                    <h2 className="flex items-center gap-2 text-lg font-semibold tracking-tight">
                        <Star className="text-brand-text h-5 w-5" /> Featured listings
                    </h2>
                    <p className="text-muted-foreground mt-1 text-sm">Featured listings sort first in browse and search. Latest listings are listed here.</p>
                    <ul className="divide-border mt-4 divide-y">
                        {listings.length === 0 && <li className="text-muted-foreground py-4 text-sm">No listings yet.</li>}
                        {listings.map((listing) => (
                            <li key={listing.id} className="flex flex-wrap items-center gap-3 py-3 text-sm">
                                {listing.is_featured && <StatusBadge status="featured" />}
                                {listing.is_sold && <StatusBadge status="sold" />}
                                {listing.moderation_status !== 'visible' && <StatusBadge status={listing.moderation_status} />}
                                <Link href={listing.url} className="font-medium hover:underline">
                                    {listing.title}
                                </Link>
                                <span className="text-muted-foreground tabular-nums">ETB {listing.price.toLocaleString()}</span>
                                <button
                                    type="button"
                                    onClick={() => router.post(`/admin/products/${listing.id}/feature`, { featured: !listing.is_featured }, { preserveScroll: true })}
                                    className={`ml-auto inline-flex min-h-9 items-center rounded-full px-4 py-1.5 text-xs font-semibold transition ${
                                        listing.is_featured ? 'hover:bg-accent border' : 'bg-brand hover:bg-brand-hover text-white'
                                    }`}
                                >
                                    {listing.is_featured ? 'Unfeature' : 'Feature'}
                                </button>
                            </li>
                        ))}
                    </ul>
                </section>
            </div>
        </MasterAppLayout>
    );
}
