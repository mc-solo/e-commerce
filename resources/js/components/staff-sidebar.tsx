import { MobileSidebarTrigger } from '@/components/mobile-sidebar-trigger';
import { NavUser } from '@/components/nav-user';
import { Sidebar, SidebarContent, SidebarFooter, SidebarHeader, SidebarMenu, SidebarMenuButton, SidebarMenuItem, useSidebar } from '@/components/ui/sidebar';
import { type NavItem, type SharedData } from '@/types';
import { Link, usePage } from '@inertiajs/react';
import { Archive, ChartNoAxesCombined, FolderTree, Home, ScrollText, ShieldAlert, SlidersHorizontal, Users } from 'lucide-react';
import AppLogo from './app-logo';

/**
 * Role-aware staff sidebar. Moderators see the moderation queue
 * and archived ads. Admins also see the dashboard, users,
 * categories, settings and the audit log. The server enforces
 * the same rules; hiding a link is never the only check.
 */
export function StaffSidebar() {
    const { state, setOpenMobile } = useSidebar();
    const { props, url } = usePage<SharedData>();
    const role = props.auth.user?.role;
    const isAdmin = role === 'admin';
    const currentPath = url.split('?')[0];

    const items: NavItem[] = [
        ...(isAdmin
            ? [{ name: 'Dashboard', href: '/dashboard', icon: ChartNoAxesCombined }]
            : [{ name: 'Dashboard', href: '/moderator-dashboard', icon: ChartNoAxesCombined }]),
        { name: 'Moderation', href: '/moderation', icon: ShieldAlert },
        { name: 'Archived ads', href: '/archived-listings', icon: Archive },
        ...(isAdmin
            ? [
                  { name: 'Users', href: '/users', icon: Users },
                  { name: 'Categories', href: '/admin/categories', icon: FolderTree },
                  { name: 'Settings', href: '/admin/settings', icon: SlidersHorizontal },
                  { name: 'Audit log', href: '/admin/audit-logs', icon: ScrollText },
              ]
            : []),
        { name: 'Marketplace', href: '/', icon: Home },
    ];

    return (
        <>
            <MobileSidebarTrigger onClick={() => setOpenMobile(true)} />
            <Sidebar collapsible="icon" variant="sidebar">
            <SidebarHeader className="mx-auto border-b py-3">
                <div className="flex h-10 items-center">
                    {state !== 'collapsed' && (
                        <Link href="/" prefetch className="flex items-center space-x-2">
                            <AppLogo isCollapsed={false} />
                        </Link>
                    )}
                </div>
                {state !== 'collapsed' && (
                    <p className="text-muted-foreground px-1 text-[11px] font-semibold tracking-[0.14em] uppercase">
                        {isAdmin ? 'Admin' : 'Moderator'}
                    </p>
                )}
            </SidebarHeader>

            <SidebarContent>
                <SidebarMenu className="mt-2 space-y-1 px-2">
                    {items.map((item) => {
                        const Icon = item.icon;
                        const isActive = currentPath === item.href;
                        return (
                            <SidebarMenuItem key={item.href}>
                                <SidebarMenuButton asChild className={`hover:bg-accent w-full rounded-md ${isActive ? 'bg-accent' : ''}`}>
                                    <Link href={item.href} className="flex items-center gap-3">
                                        {state !== 'collapsed' && (
                                            <span aria-hidden="true" className={`h-2 w-2 shrink-0 ${isActive ? 'bg-brand' : 'bg-transparent'}`} />
                                        )}
                                        {Icon && (
                                            <span className="text-brand-text flex items-center justify-center">
                                                <Icon className="h-5 w-5" strokeWidth={1.75} />
                                            </span>
                                        )}
                                        {state !== 'collapsed' && <span className={`text-sm ${isActive ? 'font-semibold' : ''}`}>{item.name}</span>}
                                    </Link>
                                </SidebarMenuButton>
                            </SidebarMenuItem>
                        );
                    })}
                </SidebarMenu>
            </SidebarContent>

                <SidebarFooter className="border-border border-t">
                    <NavUser />
                </SidebarFooter>
            </Sidebar>
        </>
    );
}
