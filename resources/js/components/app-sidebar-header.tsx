import { Breadcrumbs } from '@/components/breadcrumbs';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { type BreadcrumbItem as BreadcrumbItemType } from '@/types';
import { Bell as BellIcon, MessageCircle as ChatBubbleLeftIcon, Plus as PlusIcon, Search as MagnifyingGlassIcon } from 'lucide-react';
import { PageProps } from '@inertiajs/core';
import { usePage } from '@inertiajs/react';
import { useState } from 'react';
import SearchBox from './search-bar';
import { LanguageDropdown } from './language-dropdown';

interface User {
    id: number;
    name: string;
    email: string;
}

interface AuthProps {
    user?: User;
}

interface PagePropsExtended extends PageProps {
    auth: AuthProps;
}

export function AppSidebarHeader({
    breadcrumbs = [],
    isLeftSidebarCollapsed,
}: {
    breadcrumbs?: BreadcrumbItemType[];
    isLeftSidebarCollapsed?: boolean;
}) {
    const { props } = usePage<PagePropsExtended>();
    const { auth } = props;
    const currentUrl = window.location.pathname;
    const isCreateRoute = currentUrl.endsWith('/products/create');
    const isAuthenticated = auth.user && auth.user.id;
    const [isSearchOpen, setSearchOpen] = useState(false);

    return (
        <>
            <header className="bg-background/95 supports-[backdrop-filter]:bg-background/90 sticky top-0 z-50 border-b backdrop-blur">
                {/* Mobile Layout (sm and below) */}
                <div className="block md:hidden">
                    {/* First Row */}
                    <div className="flex h-16 items-center justify-between gap-2 px-4">
                        {/* No logo at mobile width (issue #59): spacer keeps
                            the fixed menu trigger's place so actions stay right */}
                        <div className="w-11 shrink-0" aria-hidden="true" />
                        {/* Empty middle: no logo, no centered auth (issue #59) */}
                        <div className="flex-1" aria-hidden="true" />
                        <div className="flex items-center gap-1">
                            {isAuthenticated ? (
                                <>
                                    <Button variant="ghost" size="icon" aria-label="Notifications">
                                        <BellIcon className="h-5 w-5" />
                                    </Button>
                                    <Button variant="ghost" size="icon" aria-label="Messages">
                                        <ChatBubbleLeftIcon className="h-5 w-5" />
                                    </Button>
                                    <LanguageDropdown />
                                </>
                            ) : (
                                <>
                                    <LanguageDropdown />
                                    {/* Single guest action on mobile: combined
                                        log in or sign up screen (issue #59) */}
                                    <Button asChild>
                                        <a href={route('login')}>Login</a>
                                    </Button>
                                </>
                            )}
                        </div>
                    </div>
                    {/* Second Row */}
                    <div className="flex justify-center px-4 pb-4">
                        <div className="w-full max-w-md">
                            <SearchBox />
                        </div>
                    </div>
                </div>

                {/* Desktop Layout (md and above) */}
                <div className="hidden h-16 items-center justify-between gap-4 px-4 md:flex md:px-6">
                    {/* Left Section - Empty space where sidebar trigger was */}
                    <div className="flex items-center w-8">
                        {/* Sidebar trigger removed */}
                    </div>

                    {/* Center Section - Search */}
                    <div className="flex-1 max-w-xl px-4">
                        <SearchBox />
                    </div>

                    {/* Right Section */}
                    <div className="flex items-center gap-1 md:gap-2">
                        <Button variant="ghost" size="icon" className="md:hidden" onClick={() => setSearchOpen(!isSearchOpen)} aria-label="Search">
                            <MagnifyingGlassIcon className="h-5 w-5" />
                        </Button>
                        {isAuthenticated ? (
                            <>
                                {!isCreateRoute && (
                                    <a href={route('products.create')}>
                                        <Button variant="default" className="hidden gap-1.5 px-5 sm:inline-flex">
                                            <PlusIcon className="h-5 w-5" />
                                            <span>Post Item</span>
                                        </Button>
                                    </a>
                                )}
                                <div className="flex items-center gap-1">
                                    <Button variant="ghost" size="icon" aria-label="Notifications">
                                        <BellIcon className="h-5 w-5" />
                                    </Button>
                                    <Button variant="ghost" size="icon" aria-label="Messages">
                                        <ChatBubbleLeftIcon className="h-5 w-5" />
                                    </Button>
                                    <LanguageDropdown />
                                </div>
                            </>
                        ) : (
                            <div className="flex items-center gap-2">
                                {!isCreateRoute && (
                                    <a href={route('products.create')}>
                                        <Button variant="default" className="hidden gap-1.5 px-5 sm:inline-flex">
                                            <PlusIcon className="h-5 w-5" />
                                            <span>Post Item</span>
                                        </Button>
                                    </a>
                                )}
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

            </header>
        </>
    );
}
