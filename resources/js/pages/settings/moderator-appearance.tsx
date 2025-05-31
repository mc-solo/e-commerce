import { Head } from '@inertiajs/react';

import AppearanceTabs from '@/components/appearance-tabs';
import HeadingSmall from '@/components/heading-small';
import { type BreadcrumbItem } from '@/types';

import ModeratorAppLayout from '@/layouts/moderator-app-layout';
import ModeratorSettingsLayout from '@/layouts/settings/moderator_layout';

const breadcrumbs: BreadcrumbItem[] = [
    {
        title: 'Appearance settings',
        href: '/settings/moderator-appearance',
    },
];

export default function Appearance() {
    return (
        <ModeratorAppLayout breadcrumbs={breadcrumbs}>
            <Head title="Appearance settings" />

            <ModeratorSettingsLayout>
                <div className="space-y-6">
                    <HeadingSmall title="Appearance settings" description="Update your account's appearance settings" />
                    <AppearanceTabs />
                </div>
            </ModeratorSettingsLayout>
        </ModeratorAppLayout>
    );
}
