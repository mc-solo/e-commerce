// import React from 'react';
import { NavFooter } from '@/components/nav-footer';
import { NavUser } from '@/components/nav-user';
import { Sidebar, SidebarContent, SidebarFooter, SidebarHeader, SidebarMenu, SidebarMenuButton, SidebarMenuItem, useSidebar } from '@/components/ui/sidebar';
import { type NavItem } from '@/types';
import { Link } from '@inertiajs/react';
import { useMemo, useState } from 'react';
import * as LucideIcons from 'lucide-react';
import AppLogo from './app-logo';
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { CandlestickChart, Binoculars } from 'lucide-react';
import { usePage } from '@inertiajs/react'


const footerNavItems: NavItem[] = [
  {
    name: 'Watchlist',
    href: '/user/watchlist',
    icon: CandlestickChart,
  },
  {
    name: 'Sales Insights',
    href: '/user/sales-insights',
    icon: Binoculars,
  },
];

// Helper to get icon component by name
function getLucideIcon(name?: string) {
  if (!name) return null;
  // @ts-ignore
  return LucideIcons[name] || null;
}

export function AppSidebar() {
  const [currentSubmenu, setCurrentSubmenu] = useState<string | null>(null);
  const { state, toggleSidebar } = useSidebar();
  const { props } = usePage<{ categories: NavItem[] }>();
  const categories = useMemo(() => props.categories, [props.categories]);

  const currentItem = useMemo(
    () => categories.find(i => i.name === currentSubmenu),
    [categories, currentSubmenu]
  );

  return (
    <Sidebar collapsible="icon" variant="inset">
      <SidebarHeader className="mx-auto py-3 border-b">
        <div className="flex items-center justify-between">
          {currentSubmenu ? (
            <button
              onClick={() => setCurrentSubmenu(null)}
              className="flex items-center gap-2 px-2 py-1.5 rounded-md hover:bg-accent hover:text-accent-foreground transition-all duration-200"
            >
              {getLucideIcon('ChevronRight') && (
                // @ts-ignore
                <LucideIcons.ChevronRight className="h-4 w-4 rotate-180 transform transition-transform duration-200" />
              )}
              {state !== "collapsed" && (
                <span className="text-sm font-medium">Back</span>
              )}
            </button>
          ) : (
            <Link href="/home" prefetch className="flex items-center space-x-2 ">
              <AppLogo isCollapsed={state === "collapsed"} />
            </Link>
          )}
        </div>
      </SidebarHeader>

      <SidebarContent className="relative overflow-hidden h-[calc(100vh-3.5rem)]">
        {/* Main Categories Panel */}
        <div
          className={`absolute w-full h-full transition-transform duration-300 ease-in-out transform ${currentSubmenu && state !== "collapsed"
              ? '-translate-x-full opacity-0'
              : 'translate-x-0 opacity-100'
            }`}
        >
          <SidebarMenu className="mt-3">
            {categories.map((item) => {
              const Icon = getLucideIcon(typeof item.icon === 'string' ? item.icon : undefined);
              return (
                <SidebarMenuItem key={item.name}>
                  {item.subcategories ? (
                    <TooltipProvider>
                      <Tooltip open={state === "collapsed" ? undefined : false}>
                        <TooltipTrigger asChild>
                          <button
                            onClick={() => {
                              if (state === "collapsed") {
                                toggleSidebar();
                              } else {
                                setCurrentSubmenu(item.name);
                              }
                            }}
                            className={`w-full rounded-md transition-all duration-200 hover:bg-accent hover:text-accent-foreground ${currentSubmenu === item.name ? 'bg-accent' : ''
                              }`}
                          >
                            <SidebarMenuButton className="justify-between pr-3">
                              <div className="flex items-center gap-4">
                                <div className="rounded-sm text-primary">
                                  {Icon && (
                                    <div className="p-1 rounded-sm bg-primary/10 text-primary">
                                      <Icon className="h-6 w-6" />
                                    </div>
                                  )}
                                </div>
                                {state !== "collapsed" && (
                                  <span className="text-sm">{item.name}</span>
                                )}
                              </div>
                              {state !== "collapsed" && getLucideIcon('ChevronRight') && (
                                // @ts-ignore
                                <LucideIcons.ChevronRight className="h-4 w-4 text-muted-foreground transition-transform duration-200 group-hover:translate-x-1" />
                              )}
                            </SidebarMenuButton>
                          </button>
                        </TooltipTrigger>
                        <TooltipContent side="right" sideOffset={5}>
                          <p>{item.name}</p>
                        </TooltipContent>
                      </Tooltip>
                    </TooltipProvider>
                  ) : (
                    <TooltipProvider>
                      <Tooltip open={state === "collapsed" ? undefined : false}>
                        <TooltipTrigger asChild>
                          <Link
                            href={item.href}
                            className="w-full rounded-md transition-colors duration-200 hover:bg-accent hover:text-accent-foreground"
                          >
                            <SidebarMenuButton className="gap-3">
                              <div className="p-1 rounded-sm bg-primary/10 text-primary">
                                {Icon && <Icon className="h-4 w-4" />}
                              </div>
                              {state !== "collapsed" && (
                                <span className="text-sm font-medium">{item.name}</span>
                              )}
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
                  const Icon = getLucideIcon(typeof currentItem?.icon === 'string' ? currentItem.icon : undefined);
                  return Icon ? (
                    <div className="p-1 rounded-sm bg-primary/10 text-primary">
                      <Icon className="h-4 w-4" />
                    </div>
                  ) : null;
                })()}
                <span>{currentSubmenu}</span>
              </div>

              <div className="space-y-1 py-2">
                {/* {categories.find(i => i.name === currentSubmenu)?.subcategories?.map((sub) => (
                  <SidebarMenuItem key={sub.name}>
                    <Link 
                      href={`${sub.href}/${sub.id}`} 
                      className="w-full rounded-md transition-all duration-200 hover:bg-accent hover:text-accent-foreground"
                    >
                      <SidebarMenuButton className="pl-10 pr-3 py-2">
                        <span className="text-sm">{sub.name}</span>
                      </SidebarMenuButton>
                    </Link>
                  </SidebarMenuItem>
                ))} */}
                {categories.find(i => i.name === currentSubmenu)?.subcategories?.map((sub) => (
                  <SidebarMenuItem key={sub.name}>
                    <Link
                      href={`/${currentSubmenu.toLowerCase()}/${sub.name.toLowerCase()}/${sub.id}`}
                      className="w-full rounded-md transition-all duration-200 hover:bg-accent hover:text-accent-foreground"
                    >
                      <SidebarMenuButton className="pl-10 pr-3 py-2">
                        <span className="text-sm">{sub.name}</span>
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