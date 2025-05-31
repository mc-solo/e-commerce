import { Head } from '@inertiajs/react';

import AppearanceTabs from '@/components/appearance-tabs';
import HeadingSmall from '@/components/heading-small';
import { type BreadcrumbItem } from '@/types';

import MasterAppLayout from '@/layouts/master-app-layout';
import MasterSettingsLayout from '@/layouts/settings/master_layout';

const breadcrumbs: BreadcrumbItem[] = [
    {
        title: 'Appearance settings',
        href: '/settings/master-appearance',
    },
];

export default function Appearance() {
    return (
        <MasterAppLayout breadcrumbs={breadcrumbs}>
            <Head title="Appearance settings" />

            <MasterSettingsLayout>
                <div className="space-y-6">
                    <HeadingSmall title="Appearance settings" description="Update your account's appearance settings" />
                    <AppearanceTabs />
                </div>
            </MasterSettingsLayout>
        </MasterAppLayout>
    );
}
