import { cn } from '@/lib/utils';

/**
 * ET COM brand mark: orange #FF5E1F rounded square with black እ glyph.
 * Owner-supplied brand set (public/brand/logo-mark.svg), used where space
 * is tight: mobile header, collapsed sidebar, auth card/split layouts.
 */
export default function AppLogoIcon({ className }: { className?: string }) {
    return (
        <img
            src="/brand/logo-mark.svg"
            alt=""
            aria-hidden="true"
            draggable={false}
            className={cn('aspect-square shrink-0 select-none', className)}
        />
    );
}
