import { NavFooter } from '@/components/nav-footer';
import { NavMain } from '@/components/nav-main';
import { NavUser } from '@/components/nav-user';
import { Sidebar, SidebarContent, SidebarFooter, SidebarHeader, SidebarMenu, SidebarMenuButton, SidebarMenuItem } from '@/components/ui/sidebar';
import { type NavItem } from '@/types';
import { Link } from '@inertiajs/react';
import { Lamp, Cpu, House,   Wrench, Briefcase, CarFront, Binoculars, ShoppingBag, CandlestickChart, Book, LucideAirVent, Shirt} from 'lucide-react';
import AppLogo from './app-logo';

const mainNavItems: NavItem[] = [
    {
        title: 'Electronics',
        href: '/electronics',
        icon: Cpu,
        subCategories: [
            {
                title: 'Mobile Phones',
                href: '/electronics/mobile-phones',
            },
            {
                title: 'Tablets',
                href: '/electronics/tablets',
            },
            {
                title: 'Computers & PCs',
                href: '/electronics/computers',
            },
        ],
    },
    {
        title: 'Fashion & Beauty',
        href: '/fashions',
        icon: Shirt,
    },
    {
        title: 'Automotives',
        href: '/automotives',
        icon: CarFront,
    },
    {
        title: 'Houses',
        href: '/houses',
        icon: House,
    },
    {
        title: 'Furniture & Appliances',
        href: '/furniture',
        icon: Lamp,
    },
    {
        title: 'Services',
        href: '/services',
        icon: Wrench,
    },
    {
        title: 'Jobs',
        href: '/jobs',
        icon: Briefcase,
    },
    {
        title: 'Books',
        href: '/furniture',
        icon: Book,
    },
    {
        title: 'Others',
        href: '/others',
        icon: ShoppingBag,
    },
];


// todo: implement a guard for this items -- they should not be seen for an unauthenticated user
const footerNavItems: NavItem[] = [
    {
        title: 'Watchlist',
        href: '/user/watchlist',
        icon: CandlestickChart,
    },
    {
        title: 'Sales Insights',
        href: '/user/sales-insights',
        icon: Binoculars,
    }
    
];

export function AppSidebar() {
    return (
        <Sidebar collapsible="icon" variant="inset">
            <SidebarHeader>
                <SidebarMenu>
                    <SidebarMenuItem>
                        <SidebarMenuButton size="lg" asChild>
                            <Link href="/home" prefetch>
                                <AppLogo />
                            </Link>
                        </SidebarMenuButton>
                    </SidebarMenuItem>
                </SidebarMenu>
            </SidebarHeader>

            <SidebarContent>
                <NavMain items={mainNavItems} />
            </SidebarContent>

            <SidebarFooter>
                <NavFooter items={footerNavItems} className="mt-auto" />
                <NavUser />
            </SidebarFooter>
        </Sidebar>
    );
}
