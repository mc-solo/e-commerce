// import React from 'react';
import { NavFooter } from '@/components/nav-footer';
import { NavUser } from '@/components/nav-user';
import { Sidebar, SidebarContent, SidebarFooter, SidebarHeader, SidebarMenu, SidebarMenuButton, SidebarMenuItem, useSidebar } from '@/components/ui/sidebar';
import { type NavItem } from '@/types';
import { Link } from '@inertiajs/react';
import { useState } from 'react';
import { Archive, Lamp, User, House, Wrench, Briefcase, CarFront, Binoculars, ShoppingBag, CandlestickChart, Book, ChevronRight, Shirt, LucideIcon } from 'lucide-react';
import AppLogo from './app-logo';
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";

const mainNavItems: NavItem[] = [
  {
    name: 'Users',
    href: '/users',
    icon: User,
  },
  {
    name: 'Archived ads',
    href: '/archived-listings',
    icon: Archive,
  },

];



export function MatsterAppSidebar() {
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
              {state !== "collapsed" && <AppLogo isCollapsed={false} />}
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
                          className={`w-full rounded-md transition-all duration-200 hover:bg-accent hover:text-accent-foreground ${
                            currentSubmenu === item.name ? 'bg-accent' : ''
                          }`}
                        >
                          <SidebarMenuButton className="justify-between pr-3">
                            <div className="flex items-center gap-4">
                              <div className="rounded-sm text-primary">
                                {item.icon && <item.icon className="h-6 w-6" />}
                              </div>
                              {state !== "collapsed" && (
                                <span className="text-sm">{item.name}</span>
                              )}
                            </div>
                            {state !== "collapsed" && (
                              <ChevronRight className="h-4 w-4 text-muted-foreground transition-transform duration-200 group-hover:translate-x-1" />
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
                              {item.icon && <item.icon className="h-4 w-4" />}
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
                  const currentItem = mainNavItems.find(i => i.name === currentSubmenu);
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
                {mainNavItems.find(i => i.name === currentSubmenu)?.subcategories?.map((sub) => (
                  <SidebarMenuItem key={sub.name}>
                    <Link 
                      href={sub.href} 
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
          <NavUser />
        </div>
      </SidebarFooter>
    </Sidebar>
  );
}