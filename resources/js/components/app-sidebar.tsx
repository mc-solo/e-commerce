// import React from 'react';
import { NavFooter } from '@/components/nav-footer';
import { NavUser } from '@/components/nav-user';
import { Sidebar, SidebarContent, SidebarFooter, SidebarHeader, SidebarMenu, SidebarMenuButton, SidebarMenuItem, useSidebar } from '@/components/ui/sidebar';
import { type NavItem } from '@/types';
import { Link } from '@inertiajs/react';
import { useState } from 'react';
import { Lamp, Cpu, House, Wrench, Briefcase, CarFront, Binoculars, ShoppingBag, CandlestickChart, Book, ChevronRight, Shirt, LucideIcon } from 'lucide-react';
import AppLogo from './app-logo';
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";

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
        title: 'Computers & Laptops',
        href: '/electronics/computers',
      },
      {
        title: 'Gadgets',
        href: '/electronics/gadgets',
      },
    ],
  },
  {
    title: 'Fashion & Beauty',
    href: '/fashions',
    icon: Shirt,
    subCategories: [
      {
        title: 'Clothing',
        href: '/fashion/clothing',
      },
      {
        title: 'Accessories',
        href: '/fashion/accessories',
      },
      {
        title: 'Beauty',
        href: '/fashion/beauty',
      },
      {
        title: 'Shoes',
        href: '/fashion/shoes',
      },
      {
        title: 'Bags',
        href: '/fashion/bags',
      },
      {
        title: 'Jewelry',
        href: '/fashion/jewelry',
      },
      {
        title: 'Watches',
        href: '/fashion/watches',
      },
    ],
  },
  {
    title: 'Automotives',
    href: '/automotives',
    icon: CarFront,
    subCategories: [
      {
        title: 'Cars',
        href: '/automotives/cars',
      },
      {
        title: 'Bikes',
        href: '/automotives/bikes',
      },
      {
        title: 'Spare Parts',
        href: '/automotives/spare-parts',
      },
    ],
  },
  {
    title: 'Houses',
    href: '/houses',
    icon: House,
    subCategories: [
      {
        title: 'Rent',
        href: '/houses/rent',
      },
      {
        title: 'Sale',
        href: '/houses/sale',
      },
      {
        title: 'Land',
        href: '/houses/land',
      },
    ],
  },
  {
    title: 'Furniture & Appliances',
    href: '/furniture',
    icon: Lamp,
    subCategories: [
      {
        title: 'Furniture',
        href: '/furniture/furniture',
      },
      {
        title: 'Appliances',
        href: '/furniture/appliances',
      },
    ],
  },
  {
    title: 'Services',
    href: '/services',
    icon: Wrench,
    subCategories: [
      {
        title: 'Services',
        href: '/services/services',
      },
      {
        title: 'Jobs',
        href: '/services/jobs',
      },
      {
        title: 'Events',
        href: '/services/events',
      },
      {
        title: 'Tutors',
        href: '/services/tutors',
      },
      {
        title: 'Other',
        href: '/services/other',
      },
    ],
  },
  {
    title: 'Jobs',
    href: '/jobs',
    icon: Briefcase,
    subCategories: [
      {
        title: 'Jobs',
        href: '/jobs/jobs',
      },
      {
        title: 'Freelancing',
        href: '/jobs/freelancing',
      },
      {
        title: 'Other',
        href: '/jobs/other',
      },
      {
        title: 'Software',
        href: '/jobs/software',
      },
      {
        title: 'Design',
        href: '/jobs/design',
      },
      {
        title: 'Other',
        href: '/jobs/other',
      },
    ],
  },
  {
    title: 'Books',
    href: '/furniture',
    icon: Book,
    subCategories: [
      {
        title: 'Fiction',
        href: '/books/fiction',
      },
      {
        title: 'Non-Fiction',
        href: '/books/non-fiction',
      },
      {
        title: 'Other',
        href: '/books/other',
      },
    ],
  },
  {
    title: 'Others',
    href: '/others',
    icon: ShoppingBag,
  },
];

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
  },
];

export function AppSidebar() {
  const [currentSubmenu, setCurrentSubmenu] = useState<string | null>(null);
  const { state, toggleSidebar } = useSidebar();

  return (
    <Sidebar collapsible="icon" variant="inset">
      <SidebarHeader className="mx-auto py-3 border-b">
        <div className="flex items-center justify-between">
          {currentSubmenu ? (
            <button
              onClick={() => setCurrentSubmenu(null)}
              className="flex items-center gap-2 px-2 py-1.5 rounded-md hover:bg-accent hover:text-accent-foreground transition-all duration-200"
            >
              <ChevronRight className="h-4 w-4 rotate-180 transform transition-transform duration-200" />
              {state !== "collapsed" && (
                <span className="text-sm font-medium">Back</span>
              )}
            </button>
          ) : (
            <div className="h-9 flex items-center cursor-pointer">
              <AppLogo isCollapsed={state === "collapsed"} />
            </div>
          )}
        </div>
      </SidebarHeader>

      <SidebarContent className="relative overflow-hidden h-[calc(100vh-3.5rem)]">
        {/* Main Categories Panel */}
        <div 
          className={`absolute w-full h-full transition-transform duration-300 ease-in-out transform ${
            currentSubmenu && state !== "collapsed" 
              ? '-translate-x-full opacity-0' 
              : 'translate-x-0 opacity-100'
          }`}
        >
          <SidebarMenu className="mt-3">
            {mainNavItems.map((item) => (
              <SidebarMenuItem key={item.title}>
                {item.subCategories ? (
                  <TooltipProvider>
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <button
                          onClick={() => {
                            if (state === "collapsed") {
                              toggleSidebar();
                            } else {
                              setCurrentSubmenu(item.title);
                            }
                          }}
                          className={`w-full rounded-md transition-all duration-200 hover:bg-accent hover:text-accent-foreground ${
                            currentSubmenu === item.title ? 'bg-accent' : ''
                          }`}
                        >
                          <SidebarMenuButton className="justify-between pr-3">
                            <div className="flex items-center gap-4">
                              <div className="rounded-sm text-primary">
                                {item.icon && <item.icon className="h-6 w-6" />}
                              </div>
                              {state !== "collapsed" && (
                                <span className="text-sm">{item.title}</span>
                              )}
                            </div>
                            {state !== "collapsed" && (
                              <ChevronRight className="h-4 w-4 text-muted-foreground transition-transform duration-200 group-hover:translate-x-1" />
                            )}
                          </SidebarMenuButton>
                        </button>
                      </TooltipTrigger>
                      {state === "collapsed" && (
                        <TooltipContent side="right">
                          <p>{item.title}</p>
                        </TooltipContent>
                      )}
                    </Tooltip>
                  </TooltipProvider>
                ) : (
                  <TooltipProvider>
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <Link 
                          href={item.href} 
                          className="w-full rounded-md transition-colors duration-200 hover:bg-accent hover:text-accent-foreground"
                        >
                          <SidebarMenuButton className="gap-3">
                            <div className="p-1 rounded-sm bg-primary/10 text-primary">
                              {item.icon && <item.icon className="h-4 w-4" />}
                            </div>
                            {state !== "collapsed" && (
                              <span className="text-sm font-medium">{item.title}</span>
                            )}
                          </SidebarMenuButton>
                        </Link>
                      </TooltipTrigger>
                      {state === "collapsed" && (
                        <TooltipContent side="right">
                          <p>{item.title}</p>
                        </TooltipContent>
                      )}
                    </Tooltip>
                  </TooltipProvider>
                )}
              </SidebarMenuItem>
            ))}
          </SidebarMenu>
        </div>

        {/* Subcategories Panel */}
        {currentSubmenu && state !== "collapsed" && (
          <div 
            className="absolute w-full h-full right-0 top-0 transition-all duration-300 ease-in-out"
            style={{
              opacity: 1,
              animation: 'slideIn 0.3s ease-in-out'
            }}
          >
            <style>{`
              @keyframes slideIn {
                0% { transform: translateX(100%); opacity: 0; }
                100% { transform: translateX(0); opacity: 1; }
              }
            `}</style>
            
            <SidebarMenu>
              <div className="px-4 py-2 flex items-center gap-3 text-sm font-medium text-muted-foreground border-b border-border bg-muted/10">
                {(() => {
                  const currentItem = mainNavItems.find(i => i.title === currentSubmenu);
                  const Icon = currentItem?.icon as LucideIcon;
                  return Icon ? (
                    <div className="p-1 rounded-sm bg-primary/10 text-primary">
                      <Icon className="h-4 w-4" />
                    </div>
                  ) : null;
                })()}
                <span>{currentSubmenu}</span>
              </div>
              
              <div className="space-y-1 py-2">
                {mainNavItems.find(i => i.title === currentSubmenu)?.subCategories?.map((sub) => (
                  <SidebarMenuItem key={sub.title}>
                    <Link 
                      href={sub.href} 
                      className="w-full rounded-md transition-all duration-200 hover:bg-accent hover:text-accent-foreground"
                    >
                      <SidebarMenuButton className="pl-10 pr-3 py-2">
                        <span className="text-sm">{sub.title}</span>
                      </SidebarMenuButton>
                    </Link>
                  </SidebarMenuItem>
                ))}
              </div>
            </SidebarMenu>
          </div>
        )}
      </SidebarContent>

      <SidebarFooter className="border-t border-border ">
        <div className="flex flex-col gap-1 ">
          <NavFooter items={footerNavItems} className="mt-auto" />
          <NavUser />
        </div>
      </SidebarFooter>
    </Sidebar>
  );
}