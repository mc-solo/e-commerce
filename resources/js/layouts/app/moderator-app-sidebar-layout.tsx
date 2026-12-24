import { AccountBanners } from '@/components/account-banners';
import { AppContent } from '@/components/app-content';
import { AppShell } from '@/components/app-shell';
import { ModeratorAppSidebar } from '@/components/moderator-app-sidebar';
import { type BreadcrumbItem } from '@/types';
import { type PropsWithChildren } from 'react';

export default function ModeratorAppSidebarLayout({ children, breadcrumbs = [] }: PropsWithChildren<{ breadcrumbs?: BreadcrumbItem[] }>) {
    return (
        <AppShell variant="sidebar">
            <ModeratorAppSidebar />
            <AppContent variant="sidebar">
                <AccountBanners />
                {children}
            </AppContent>
        </AppShell>
    );
}
