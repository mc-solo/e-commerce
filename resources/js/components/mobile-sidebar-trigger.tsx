import React from 'react';
import { PanelLeft } from 'lucide-react';

interface MobileSidebarTriggerProps {
  onClick: () => void;
  className?: string;
}

export function MobileSidebarTrigger({ onClick, className = '' }: MobileSidebarTriggerProps) {
  return (
    <button
      onClick={onClick}
      className={`border-border bg-background text-foreground hover:bg-accent fixed top-3 left-4 z-[60] flex h-11 w-11 items-center justify-center rounded-full border transition-colors md:hidden ${className}`}
      aria-label="Open menu"
    >
      <PanelLeft className="text-brand h-5 w-5" />
    </button>
  );
}
