import { useState } from 'react';
import { SidebarGroup, SidebarGroupLabel, SidebarMenu, SidebarMenuButton, SidebarMenuItem } from '@/components/ui/sidebar';
import { type NavItem } from '@/types';
import { Link, usePage } from '@inertiajs/react';
import { ChevronDown } from 'lucide-react';

export function NavMain({ items = [], collapsed = false }: { items: NavItem[]; collapsed?: boolean }) {
    const [expandedKey, setExpandedKey] = useState<string | null>(null);
    const page = usePage();

    function toggleExpand(key: string) {
        if (collapsed) return;
        setExpandedKey(prev => prev === key ? null : key);
    }

    return (
        <SidebarGroup className="px-2 py-0">
            <SidebarGroupLabel>Common Categories</SidebarGroupLabel>
            <SidebarMenu>
                {items.map((item) => (
                    <div key={item.title} className="w-full">
                        <SidebarMenuItem>
                            <SidebarMenuButton  
                                asChild={!item.subCategories}
                                isActive={!item.subCategories && item.href === page.url}
                                tooltip={{ children: item.title }}
                                onClick={() => item.subCategories && toggleExpand(item.title)}
                                className={`flex items-center w-full ${item.subCategories ? 'justify-between' : ''}`}
                            >
                                {item.subCategories ? (
                                    <>
                                        <div className="flex items-center">
                                            {item.icon && <item.icon className="w-4 h-4 mr-2" />}
                                            <span>{item.title}</span>
                                        </div>
                                        <ChevronDown 
                                            className={`w-4 h-4 transition-transform duration-200 ${expandedKey === item.title ? 'rotate-180' : ''}`}
                                        />
                                    </>
                                ) : (
                                    <Link href={item.href} prefetch>
                                        {item.icon && <item.icon className="w-4 h-4 mr-2" />}
                                        <span>{item.title}</span>
                                    </Link>
                                )}
                            </SidebarMenuButton>
                        </SidebarMenuItem>
                        {item.subCategories && (
                            <div className={`overflow-hidden transition-[max-height] ease-in-out duration-200 ${expandedKey === item.title ? 'max-h-96' : 'max-h-0'}`}>
                                <SidebarMenu className="ml-4 pl-2 border-l border-gray-200 dark:border-gray-700">
                                    {item.subCategories.map((subItem) => (
                                        <SidebarMenuItem key={subItem.title}>
                                            <SidebarMenuButton asChild isActive={subItem.href === page.url}>
                                                <Link href={subItem.href} prefetch className="pl-6">
                                                    {subItem.title}
                                                </Link>
                                            </SidebarMenuButton>
                                        </SidebarMenuItem>
                                    ))}
                                </SidebarMenu>
                            </div>
                        )}
                    </div>
                ))}
            </SidebarMenu>
        </SidebarGroup>
    );
}