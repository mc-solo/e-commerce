import { cn } from '@/lib/utils';
import { Store } from 'lucide-react';

/**
 * ET COM logo mark: Lucide Store icon in a solid rounded square.
 * Replaces the default Laravel logo on auth screens and in the sidebar.
 */
export default function AppLogoIcon({ className }: { className?: string }) {
    return (
        <span
            aria-hidden="true"
            className={cn(
                'bg-brand inline-flex aspect-square items-center justify-center rounded-xl',
                className,
            )}
        >
            <Store className="h-[68%] w-[68%] text-black" strokeWidth={2.25} />
        </span>
    );
}
