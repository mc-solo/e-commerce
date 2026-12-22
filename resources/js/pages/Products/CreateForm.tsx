import PostFlow from '@/components/post-flow';
import { AppSidebarHeader } from '@/components/app-sidebar-header';
import AppLayout from '@/layouts/app-layout';
import { Head } from '@inertiajs/react';

export default function ProductCreateForm({ cities, can_post }: { cities: string[]; can_post: boolean }) {
    return (
        <AppLayout>
            <Head title="Post an item" />
            <AppSidebarHeader />
            <PostFlow mode="create" cities={cities} canPost={can_post} />
        </AppLayout>
    );
}
