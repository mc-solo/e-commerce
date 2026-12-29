import { cn } from '@/lib/utils';

/**
 * ET COM brand mark: crimson #D90429 rounded square with white እ glyph.
 * White on crimson is 5.25:1, black would be 4.0:1, so the glyph is
 * white (issue #76). Owner-supplied brand set (public/brand/logo-mark.svg?v=crimson),
 * used where space is tight: mobile header, collapsed sidebar, auth layouts.
 */
export default function AppLogoIcon({ className }: { className?: string }) {
    return (
        <img
            src="/brand/logo-mark.svg?v=crimson"
            alt=""
            aria-hidden="true"
            draggable={false}
            className={cn('aspect-square shrink-0 select-none', className)}
        />
    );
}
