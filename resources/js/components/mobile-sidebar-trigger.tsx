import React from 'react';
import { Menu } from 'lucide-react';

interface MobileSidebarTriggerProps {
  onClick: () => void;
  className?: string;
}

export function MobileSidebarTrigger({ onClick, className = '' }: MobileSidebarTriggerProps) {
  return (
    <button
      onClick={onClick}
      className={`fixed top-4 left-4 z-50 bg-sidebar text-sidebar-foreground p-2 rounded-md shadow-md hover:bg-sidebar-accent transition-colors md:hidden ${className}`}
      aria-label="Open menu"
    >
      <Menu className="h-5 w-5" />
    </button>
  );
}
