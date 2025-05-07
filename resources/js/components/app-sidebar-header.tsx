import { Breadcrumbs } from '@/components/breadcrumbs';
import { SidebarTrigger } from '@/components/ui/sidebar';
import { type BreadcrumbItem as BreadcrumbItemType } from '@/types';
import { BellIcon, ChatBubbleLeftIcon, PlusIcon, AdjustmentsHorizontalIcon, MagnifyingGlassIcon } from '@heroicons/react/24/outline';
import { Button } from '@/components/ui/button';
import { usePage, Link } from '@inertiajs/react';
import { Input } from '@/components/ui/input';
import { useState } from 'react';
import { PageProps } from '@inertiajs/core';

interface AuthProps {
  user?: {
    id: number;
    name: string;
    email: string;
  };
}

interface PagePropsExtended extends PageProps {
  auth: AuthProps;
}

export function AppSidebarHeader({ 
  breadcrumbs = [], 
  isLeftSidebarCollapsed 
}: { 
  breadcrumbs?: BreadcrumbItemType[];
  isLeftSidebarCollapsed?: boolean;
}) {
  const page = usePage();
  const { auth } = page.props as PagePropsExtended;
  const currentUrl = page.url;
  const isCreateRoute = currentUrl.endsWith('/products/create');
  const isAuthenticated = !!auth.user;
  const [isFilterOpen, setFilterOpen] = useState(false);
  const [isSearchOpen, setSearchOpen] = useState(false);

  return (
    <>
      <header className="sticky top-0 z-50 border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/90">
        {/* Mobile Layout (sm and below) */}
        <div className="block md:hidden">
          {/* First Row */}
          <div className="flex h-16 items-center px-4">
            <SidebarTrigger />
            <div className="flex-1 text-center">
              {!isAuthenticated && (
                <Button variant="outline" asChild>
                  <a href={route('login')}>Login</a>
                </Button>
              )}
            </div>
            <div className="flex items-center gap-1">
              {isAuthenticated ? (
                <>
                  <Button variant="ghost" size="icon" aria-label="Notifications">
                    <BellIcon className="h-5 w-5" />
                  </Button>
                  <Button variant="ghost" size="icon" aria-label="Messages">
                    <ChatBubbleLeftIcon className="h-5 w-5" />
                  </Button>
                </>
              ) : (
                <Button asChild>
                  <a href={route('register')}>Register</a>
                </Button>
              )}
            </div>
          </div>
          {/* Second Row */}
          <div className="px-4 pb-2">
            <div className="relative w-full">
              <Input
                type="search"
                placeholder="Search items..."
                className="w-full rounded-lg bg-muted/50 pl-4 pr-12 focus-visible:ring-1"
              />
              <Button
                variant="ghost"
                size="icon"
                className="absolute right-2 top-1/2 -translate-y-1/2"
                onClick={() => setFilterOpen(true)}
                aria-label="Filters"
              >
                <AdjustmentsHorizontalIcon className="h-5 w-5" />
              </Button>
            </div>
          </div>
        </div>

        {/* Desktop Layout (md and above) */}
        <div className="hidden md:flex h-16 items-center px-4 md:px-6">
          {/* Left Section */}
          <div className="flex flex-1 items-center gap-2 md:gap-4">
            <SidebarTrigger className="md:hidden" />
            {isLeftSidebarCollapsed ? (
              <div className="hidden md:flex items-center gap-2">
                <div className="h-8 w-8 bg-muted rounded-lg" />
                <span className="font-semibold">Logo</span>
              </div>
            ) : (
              <Breadcrumbs breadcrumbs={breadcrumbs} />
            )}
            <SidebarTrigger className="hidden md:inline-flex" />
          </div>

          {/* Center Section - Search */}
          <div className={`absolute left-0 right-0 top-16 mx-4 transition-transform duration-200 md:static md:top-0 md:mx-0 md:flex md:max-w-xl md:flex-1 ${isSearchOpen ? 'translate-y-0' : '-translate-y-full md:translate-y-0'}`}>
            <div className="relative w-full">
              <Input
                type="search"
                placeholder="Search items..."
                className="w-full rounded-lg bg-muted/50 pl-4 pr-12 focus-visible:ring-1 md:rounded-full"
                onBlur={() => setSearchOpen(false)}
              />
              <Button
                variant="ghost"
                size="icon"
                className="absolute right-2 top-1/2 -translate-y-1/2"
                onClick={() => setFilterOpen(true)}
                aria-label="Filters"
              >
                <AdjustmentsHorizontalIcon className="h-5 w-5" />
              </Button>
            </div>
          </div>

          {/* Right Section */}
          <div className="flex flex-1 items-center justify-end gap-1 md:gap-2">
            <Button
              variant="ghost"
              size="icon"
              className="md:hidden"
              onClick={() => setSearchOpen(!isSearchOpen)}
              aria-label="Search"
            >
              <MagnifyingGlassIcon className="h-5 w-5" />
            </Button>
            {isAuthenticated ? (
              <>
                {!isCreateRoute && (
                  <Link href="/products/create">
                    <Button variant="default" className="hidden gap-1.5 sm:inline-flex">
                      <PlusIcon className="h-5 w-5" />
                      <span>Post Item</span>
                    </Button>
                  </Link>
                )}
                <div className="flex items-center gap-1">
                  <Button variant="ghost" size="icon" aria-label="Notifications">
                    <BellIcon className="h-5 w-5" />
                  </Button>
                  <Button variant="ghost" size="icon" aria-label="Messages">
                    <ChatBubbleLeftIcon className="h-5 w-5" />
                  </Button>
                </div>
              </>
            ) : (
              <div className="flex gap-2">
                <Button variant="outline" asChild className="text-sm">
                  <a href={route('login')}>Login</a>
                </Button>
                <Button asChild className="text-sm">
                  <a href={route('register')}>Register</a>
                </Button>
              </div>
            )}
          </div>
        </div>

        <FilterSidebar open={isFilterOpen} onClose={() => setFilterOpen(false)} />
      </header>

      {/* Floating Post Button for mobile */}
      {isAuthenticated && !isCreateRoute && (
        <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-50 md:hidden">
          <Button 
            variant="default" 
            className="gap-1.5 rounded-full shadow-lg px-6 py-3 animate-in fade-in-20 slide-in-from-bottom-2"
          >
            <PlusIcon className="h-5 w-5" />
            <span>Post Item</span>
          </Button>
        </div>
      )}
    </>
  );
}

function FilterSidebar({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <div className={`fixed top-16 inset-x-0 bottom-0 z-50 bg-black/50 ${open ? 'block' : 'hidden'}`} onClick={onClose}>
      <aside
        className={`absolute right-0 top-0 h-screen w-full max-w-xs border-l bg-background transition-transform duration-300 ease-in-out ${
          open ? 'translate-x-0' : 'translate-x-full'
        }`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between p-4 border-b">
          <h2 className="text-lg font-semibold">Filters</h2>
          <Button
            variant="ghost"
            size="icon"
            onClick={onClose}
            aria-label="Close filters"
          >
            <span className="text-xl">×</span>
          </Button>
        </div>
        <div className="p-4">
          <div className="space-y-4">
            <div>
              <h3 className="font-medium mb-2">Price Range</h3>
              <div className="flex gap-2">
                <Input placeholder="Min" type="number" />
                <Input placeholder="Max" type="number" />
              </div>
            </div>
            <div>
              <h3 className="font-medium mb-2">Category</h3>
              <select className="w-full rounded-md border border-input bg-background p-2 text-sm">
                <option value="">All Categories</option>
                <option value="electronics">Electronics</option>
                <option value="vehicles">Vehicles</option>
                <option value="real-estate">Real Estate</option>
                <option value="fashion">Fashion</option>
              </select>
            </div>
            <div>
              <h3 className="font-medium mb-2">Location</h3>
              <Input placeholder="Enter location" type="text" />
            </div>
            <div>
              <h3 className="font-medium mb-2">Condition</h3>
              <select className="w-full rounded-md border border-input bg-background p-2 text-sm">
                <option value="">All Conditions</option>
                <option value="new">New</option>
                <option value="used">Used</option>
                <option value="refurbished">Refurbished</option>
              </select>
            </div>
            <div>
              <h3 className="font-medium mb-2">Sort By</h3>
              <select className="w-full rounded-md border border-input bg-background p-2 text-sm">
                <option value="relevance">Relevance</option>
                <option value="price_asc">Price: Low to High</option>
                <option value="price_desc">Price: High to Low</option>
                <option value="newest">Newest</option>
              </select>
            </div>
            <div className="flex gap-2 pt-4">
              <Button variant="outline" className="flex-1">Reset</Button>
              <Button className="flex-1">Apply</Button>
            </div>
          </div>
        </div>
      </aside>
    </div>
  );
}