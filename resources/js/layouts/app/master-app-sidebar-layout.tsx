import { AccountBanners } from '@/components/account-banners';
import { AppContent } from '@/components/app-content';
import { AppShell } from '@/components/app-shell';
import { StaffSidebar } from '@/components/staff-sidebar';
import { type BreadcrumbItem } from '@/types';
import { type PropsWithChildren } from 'react';

export default function MasterAppSidebarLayout({ children }: PropsWithChildren<{ breadcrumbs?: BreadcrumbItem[] }>) {
    return (
        <AppShell variant="sidebar">
            <StaffSidebar />
            <AppContent variant="sidebar">
                <AccountBanners />
                {children}
            </AppContent>
        </AppShell>
    );
}
