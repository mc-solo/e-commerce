
import { type BreadcrumbItem } from '@/types';
import { type ReactNode } from 'react';
import MasterAppSidebarLayout from './app/moderator-app-sidebar-layout';

interface AppLayoutProps {
    children: ReactNode;
    breadcrumbs?: BreadcrumbItem[];
}

export default ({ children, breadcrumbs, ...props }: AppLayoutProps) => (
    <MasterAppSidebarLayout breadcrumbs={breadcrumbs} {...props}>
        {children}
    </MasterAppSidebarLayout>
);
