
import { type BreadcrumbItem } from '@/types';
import { type ReactNode } from 'react';
import ModeratorAppSidebarLayout from './app/moderator-app-sidebar-layout';

interface AppLayoutProps {
    children: ReactNode;
    breadcrumbs?: BreadcrumbItem[];
}

export default ({ children, breadcrumbs, ...props }: AppLayoutProps) => (
    <ModeratorAppSidebarLayout breadcrumbs={breadcrumbs} {...props}>
        {children}
    </ModeratorAppSidebarLayout>
);
