'use client';

import { NavFooter } from '@/components/nav-footer';
import { NavUser } from '@/components/nav-user';
import { MobileSidebarTrigger } from '@/components/mobile-sidebar-trigger';
import {
    Sidebar,
    SidebarContent,
    SidebarFooter,
    SidebarHeader,
    SidebarMenu,
    SidebarMenuButton,
    SidebarMenuItem,
    useSidebar,
} from '@/components/ui/sidebar';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { goBrowse } from '@/lib/browse';
import { type NavItem } from '@/types';
import { Link, router, usePage } from '@inertiajs/react';
import * as LucideIcons from 'lucide-react';
import { Archive, BookOpen, Briefcase, Car, ChartNoAxesCombined, FolderTree, Star, Home, LayoutGrid, ScrollText, ShieldAlert, Shirt, SlidersHorizontal, Smartphone, Sofa, Sparkles, Users, Wrench } from 'lucide-react';
import { useMemo, useState } from 'react';
import AppLogo from './app-logo';
import { SidebarTrigger } from '@/components/ui/sidebar';

const footerNavItems: NavItem[] = [
    {
        name: 'Watchlist',
        href: '/user/watchlist',
        icon: Star,
    },
    {
        name: 'Sales Insights',
        href: '/user/sales-insights',
        icon: ChartNoAxesCombined,
    },
];

const CATEGORY_ICONS: Record<string, LucideIcons.LucideIcon> = {
    Electronics: Smartphone,
    'Fashion & Beauty': Shirt,
    Automotives: Car,
    Houses: Home,
    'Furniture & Appliances': Sofa,
    Services: Wrench,
    Jobs: Briefcase,
    Books: BookOpen,
    Others: LayoutGrid,
};

function getLucideIcon(name?: string, categoryName?: string) {
    if (categoryName && CATEGORY_ICONS[categoryName]) return CATEGORY_ICONS[categoryName];
    if (!name) return LayoutGrid;
    // @ts-ignore
    return LucideIcons[name] || LayoutGrid;
}

export function AppSidebar() {
    const [currentSubmenu, setCurrentSubmenu] = useState<string | null>(null);
    const { state, toggleSidebar, openMobile, setOpenMobile } = useSidebar();
    const { props, url } = usePage<{ categories: NavItem[]; auth?: { user?: { role?: string } | null } }>();
    const role = props.auth?.user?.role;
    // Staff links: moderators get Moderation and Archived ads,
    // admins get every staff page, regular users get none.
    const staffNavItems: NavItem[] =
        role === 'admin'
            ? [
                  { name: 'Dashboard', href: '/dashboard', icon: ChartNoAxesCombined },
                  { name: 'Moderation', href: '/moderation', icon: ShieldAlert },
                  { name: 'Archived ads', href: '/archived-listings', icon: Archive },
                  { name: 'Users', href: '/users', icon: Users },
                  { name: 'Categories', href: '/admin/categories', icon: FolderTree },
                  { name: 'Settings', href: '/admin/settings', icon: SlidersHorizontal },
                  { name: 'Audit log', href: '/admin/audit-logs', icon: ScrollText },
              ]
            : role === 'moderator'
              ? [
                    { name: 'Moderation', href: '/moderation', icon: ShieldAlert },
                    { name: 'Archived ads', href: '/archived-listings', icon: Archive },
                ]
              : [];
    const categories = useMemo(() => props.categories, [props.categories]);
    const currentPath = url.split('?')[0];
    const urlParams = new URLSearchParams(url.split('?')[1] ?? '');
    const activeCategoryId = urlParams.get('category_id');
    const activeSubcategoryId = urlParams.get('subcategory_id');

    // Category row = whole category (all subcategories). Chevron =
    // expand only. Subcategory = narrow to that subcategory. Other
    // active filters in the URL are preserved either way.
    const goLatest = () => {
        if (currentPath === '/' && !activeCategoryId && !activeSubcategoryId) return;
        setOpenMobile(false);
        setCurrentSubmenu(null);
        goBrowse({ page: 1 }, currentPath);
    };

    const goCategory = (categoryId: unknown, subcategoryId?: unknown) => {
        if (String(categoryId) === activeCategoryId && String(subcategoryId ?? '') === String(activeSubcategoryId ?? '')) return;
        const kept: Record<string, string> = {};
        for (const key of ['q', 'min_price', 'max_price', 'fuel_type']) {
            const v = urlParams.get(key);
            if (v) kept[key] = v;
        }
        setOpenMobile(false);
        goBrowse(
            { ...kept, category_id: String(categoryId), ...(subcategoryId ? { subcategory_id: String(subcategoryId) } : {}), page: 1 },
            currentPath,
        );
    };

    const currentItem = useMemo(() => categories.find((i) => i.name === currentSubmenu), [categories, currentSubmenu]);

    return (
        <>
            {/* Mobile Sidebar Trigger - only visible on mobile */}
            <MobileSidebarTrigger onClick={() => setOpenMobile(true)} />
            <Sidebar collapsible="icon" variant="sidebar">
                <SidebarHeader className="mx-auto border-b py-3">
                    {currentSubmenu ? (
                        <div className="flex items-center justify-between">
                            <SidebarMenuButton
                                onClick={() => setCurrentSubmenu(null)}
                                className="hover:bg-accent hover:text-accent-foreground flex items-center gap-2 rounded-md px-2 py-1.5 transition-all duration-200"
                            >
                                <LucideIcons.ChevronRight className="h-4 w-4 rotate-180 transform transition-transform duration-100" />
                                {state !== 'collapsed' && <span className="text-sm">Back</span>}
                            </SidebarMenuButton>
                        </div>
                    ) : (
                        state === 'collapsed' ? (
                            // Collapsed rail stays clean: no logo, just the
                            // toggle in the logo's place (same header height,
                            // so the icon rail does not jump).
                            <div className="flex h-10 items-center justify-center">
                                <SidebarTrigger />
                            </div>
                        ) : (
                            <div className="flex items-center justify-between">
                                <Link href="/" prefetch className="flex items-center space-x-2">
                                    <AppLogo isCollapsed={false} />
                                </Link>
                                <SidebarTrigger className="ml-8" />
                            </div>
                        )
                    )}
                </SidebarHeader>

                <SidebarContent className="relative h-[calc(100vh-3.5rem)] overflow-hidden">
                    {/* Main Categories Panel */}
                    <div className={`absolute h-full w-full transform transition-transform duration-100 ease-in-out ${currentSubmenu && state !== 'collapsed' ? '-translate-x-full opacity-0' : 'translate-x-0 opacity-100'
                        }`}>
                        {state !== 'collapsed' && (
                            <p className="text-muted-foreground px-4 pt-6 pb-1 text-[11px] font-semibold tracking-[0.14em] uppercase">Categories</p>
                        )}
                        <SidebarMenu className="mt-2 space-y-1 px-2">
                            <SidebarMenuItem>
                                <SidebarMenuButton
                                    onClick={goLatest}
                                    aria-current={currentPath === '/' && !activeCategoryId ? 'page' : undefined}
                                    className={`hover:bg-accent hover:text-accent-foreground w-full rounded-md transition-all duration-100 ${currentPath === '/' && !activeCategoryId ? 'bg-accent' : ''}`}
                                >
                                    <div className={`flex items-center ${state === 'collapsed' ? 'w-full justify-center' : 'gap-3'}`}>
                                        {state !== 'collapsed' && <span aria-hidden="true" className={`h-2 w-2 shrink-0 ${currentPath === '/' && !activeCategoryId ? 'bg-brand' : 'bg-transparent'}`} />}
                                        <div className="text-brand-text flex items-center justify-center"><Sparkles className="h-6 w-6" strokeWidth={1.75} /></div>
                                        {state !== 'collapsed' && <span className={`text-sm ${currentPath === '/' && !activeCategoryId ? 'font-semibold' : ''}`}>Latest posts</span>}
                                    </div>
                                </SidebarMenuButton>
                            </SidebarMenuItem>
                            {categories.map((item) => {
                                const Icon = getLucideIcon(typeof item.icon === 'string' ? item.icon : undefined, item.name);
                                const isActive = activeCategoryId !== null && String(item.id) === activeCategoryId;
                                // Issue #97: only Electronics,
                                // Automotives and Houses expand to
                                // subcategories. The other six are
                                // plain category rows, no chevron.
                                const hasSubcategories = (item.subcategories?.length ?? 0) > 0;
                                return (
                                    <SidebarMenuItem key={item.name}>
                                        {item.subcategories ? (
                                            <TooltipProvider>
                                                <Tooltip open={state === 'collapsed' ? undefined : false}>
                                                    <TooltipTrigger asChild>
                                                        <SidebarMenuButton
                                                            onClick={() => {
                                                                if (state === 'collapsed') {
                                                                    toggleSidebar();
                                                                } else {
                                                                    goCategory(item.id);
                                                                }
                                                            }}
                                                            className={`hover:bg-accent hover:text-accent-foreground w-full justify-between rounded-md pr-3 transition-all duration-100 ${isActive ? 'bg-accent' : ''
                                                                }`}
                                                        >
                                                            <div className={`flex items-center ${state === 'collapsed' ? 'w-full justify-center' : 'gap-3'}`}>
                                                                {state !== 'collapsed' && (
                                                                    <span aria-hidden="true" className={`h-2 w-2 shrink-0 ${isActive ? 'bg-brand' : 'bg-transparent'}`} />
                                                                )}
                                                                {Icon && (
                                                                    <div className="text-brand-text cursor-pointer rounded-sm flex items-center justify-center transition-colors duration-200">
                                                                        <Icon className="h-6 w-6" strokeWidth={1.75} />
                                                                    </div>
                                                                )}
                                                                {state !== 'collapsed' && <span className={`text-sm ${isActive ? 'font-semibold' : ''}`}>{item.name}</span>}
                                                            </div>
                                                            {state !== 'collapsed' && hasSubcategories && (
                                                                <span
                                                                    role="button"
                                                                    aria-label={`Show ${item.name} subcategories`}
                                                                    onClick={(e) => {
                                                                        e.stopPropagation();
                                                                        setCurrentSubmenu(item.name);
                                                                    }}
                                                                    className="hover:bg-accent-foreground/10 -mr-1 flex h-8 w-8 items-center justify-center rounded-md"
                                                                >
                                                                    <LucideIcons.ChevronRight className="text-muted-foreground h-4 w-4 transition-transform duration-100 hover:translate-x-1" />
                                                                </span>
                                                            )}
                                                        </SidebarMenuButton>
                                                    </TooltipTrigger>
                                                    <TooltipContent side="right" sideOffset={5}>
                                                        <p>{item.name}</p>
                                                    </TooltipContent>
                                                </Tooltip>
                                            </TooltipProvider>
                                        ) : (
                                            <TooltipProvider>
                                                <Tooltip open={state === 'collapsed' ? undefined : false}>
                                                    <TooltipTrigger asChild>
                                                        <Link
                                                            href={item.href}
                                                            className={`hover:bg-accent hover:text-accent-foreground w-full rounded-md transition-colors duration-200 ${isActive ? 'bg-accent text-accent-foreground' : ''
                                                                }`}
                                                        >
                                                            <SidebarMenuButton className="gap-4">
                                                                {Icon && (
                                                                    <div className="bg-muted/20 text-brand-text rounded-sm p-1 flex items-center justify-center transition-colors duration-200">
                                                                        <Icon className="h-5 w-5" strokeWidth={1.75} />
                                                                    </div>
                                                                )}
                                                                {state !== 'collapsed' && <span className="text-sm">{item.name}</span>}
                                                            </SidebarMenuButton>
                                                        </Link>
                                                    </TooltipTrigger>
                                                    <TooltipContent side="right" sideOffset={5}>
                                                        <p>{item.name}</p>
                                                    </TooltipContent>
                                                </Tooltip>
                                            </TooltipProvider>
                                        )}
                                    </SidebarMenuItem>
                                );
                            })}
                        </SidebarMenu>
                    </div>

                    {/* Subcategories Panel */}
                    {currentSubmenu && state !== 'collapsed' && (
                        <div
                            className="absolute top-0 right-0 h-full w-full transition-all duration-300 ease-in-out"
                            style={{
                                opacity: 1,
                                animation: 'slideIn 0.1s ease-in-out',
                            }}
                        >
                            <style>{`
              @keyframes slideIn {
                0% { transform: translateX(100%); opacity: 0; }
                100% { transform: translateX(0); opacity: 1; }
              }
            `}</style>

                            <SidebarMenu>
                                <div className="text-muted-foreground border-border bg-muted/10 flex items-center gap-3 border-b px-4 py-2 text-sm font-medium">
                                    {(() => {
                                        const Icon = getLucideIcon(typeof currentItem?.icon === 'string' ? currentItem.icon : undefined, currentItem?.name);
                                        return Icon ? (
                                            <div className="bg-muted/20 text-brand-text rounded-sm transition-colors duration-200">
                                                <Icon className="h-5 w-5" strokeWidth={1.75} />
                                            </div>
                                        ) : null;
                                    })()}
                                    <span>{currentSubmenu}</span>
                                </div>

                                <div className="space-y-3 py-2">
                                    {currentItem?.subcategories?.map((sub) => {
                                        return (
                                            <SidebarMenuItem key={sub.name}>
                                                <button
                                                    type="button"
                                                    onClick={() => goCategory(currentItem?.id, sub.id)}
                                                    className={`hover:bg-accent hover:text-accent-foreground w-full rounded-md text-left transition-all duration-200 ${activeSubcategoryId !== null && String(sub.id) === activeSubcategoryId ? 'bg-accent' : ''}`}
                                                >
                                                    <SidebarMenuButton className="py-2 pr-3 pl-10">
                                                        <span aria-hidden="true" className={`mr-2 inline-block h-2 w-2 shrink-0 ${activeSubcategoryId !== null && String(sub.id) === activeSubcategoryId ? 'bg-brand' : 'bg-transparent'}`} />
                                                        <span className="text-sm">{sub.name}</span>
                                                    </SidebarMenuButton>
                                                </button>
                                            </SidebarMenuItem>
                                        )
                                    })}
                                </div>
                            </SidebarMenu>
                        </div>
                    )}
                </SidebarContent>

                <SidebarFooter className="border-border border-t">
                    <div className="flex flex-col gap-1">
                        {staffNavItems.length > 0 && <NavFooter items={staffNavItems} className="mt-auto" />}
                        <NavFooter items={footerNavItems} className="mt-auto" />
                        <NavUser />
                    </div>
                </SidebarFooter>
            </Sidebar>
        </>
    );
}
