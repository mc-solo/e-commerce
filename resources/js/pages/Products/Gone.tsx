import { AppSidebarHeader } from '@/components/app-sidebar-header';
import AppLayout from '@/layouts/app-layout';
import { Head, Link } from '@inertiajs/react';
import { PackageX, Search } from 'lucide-react';

export default function Gone({ title }: { title?: string }) {
    return (
        <AppLayout>
            <AppSidebarHeader />
            <Head title="Listing no longer available" />
            <div className="mx-auto flex w-full max-w-xl flex-col items-center px-4 py-20 text-center">
                <div className="bg-muted flex h-20 w-20 items-center justify-center rounded-full">
                    <PackageX className="text-muted-foreground h-10 w-10" />
                </div>
                <h1 className="mt-6 text-2xl font-bold tracking-tight">This listing is gone</h1>
                <p className="text-muted-foreground mt-2 leading-relaxed">
                    {title ? <>“{title}” was sold or removed by the seller.</> : 'It was sold or removed by the seller.'} The link will not point to a
                    different post.
                </p>
                <Link
                    href="/home"
                    className="bg-primary text-primary-foreground hover:bg-primary/90 mt-8 inline-flex min-h-12 items-center gap-2 rounded-full px-7 font-semibold transition"
                >
                    <Search className="h-5 w-5" /> Browse listings
                </Link>
            </div>
        </AppLayout>
    );
}
