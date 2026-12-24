import { AccountBanners } from '@/components/account-banners';
import { AppContent } from '@/components/app-content';
import { AppShell } from '@/components/app-shell';
import { AppSidebar } from '@/components/app-sidebar';
import { FloatingPostButton } from '@/components/floating-post-button';
// import { AppSidebarHeader } from '@/components/app-sidebar-header';
import { type BreadcrumbItem } from '@/types';
import { type PropsWithChildren } from 'react';

export default function AppSidebarLayout({ children, breadcrumbs = [] }: PropsWithChildren<{ breadcrumbs?: BreadcrumbItem[] }>) {
    return (
        <AppShell variant="sidebar">
            <AppSidebar />
            <AppContent variant="sidebar">
                <AccountBanners />
                {children}
            </AppContent>
            {/* Mobile Post button on every browsing page, guests
                included: the create route sends guests to login
                and returns them here after sign-in. */}
            <FloatingPostButton />
        </AppShell>
    );
}
