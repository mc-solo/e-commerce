import { Link, usePage } from '@inertiajs/react';
import { Plus } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';

/**
 * Floating Post button for browsing listings on mobile (issue #59).
 *
 * Visible at the top of the list, hides while scrolling down through
 * listings, and comes back as soon as the user scrolls up. A 24px
 * travel threshold from the last direction anchor keeps small jitter
 * from flickering it. Desktop keeps the header Post Item button, so
 * this renders below the md breakpoint only.
 */
export function FloatingPostButton() {
    const { url } = usePage();
    const [visible, setVisible] = useState(true);
    const anchorY = useRef(0);
    const ticking = useRef(false);

    useEffect(() => {
        anchorY.current = window.scrollY;

        const onScroll = () => {
            if (ticking.current) return;
            ticking.current = true;
            requestAnimationFrame(() => {
                ticking.current = false;
                const y = window.scrollY;
                if (y <= 80) {
                    setVisible(true);
                    anchorY.current = y;
                } else if (y - anchorY.current > 24) {
                    setVisible(false);
                    anchorY.current = y;
                } else if (anchorY.current - y > 24) {
                    setVisible(true);
                    anchorY.current = y;
                }
            });
        };

        window.addEventListener('scroll', onScroll, { passive: true });
        return () => window.removeEventListener('scroll', onScroll);
    }, []);

    // Not on the post form itself, and not on listing detail
    // (issue #92): detail has its own sticky Call/Message bar at
    // the bottom on mobile and tablet, and this button would
    // cover it. Detail is the only bare /products/{slug} page.
    const path = url.split('?')[0];
    if (path.startsWith('/products/create') || path.includes('/edit') || /^\/products\/[^/]+$/.test(path)) {
        return null;
    }

    return (
        <Link
            href={route('products.create')}
            aria-label="Post an item"
            aria-hidden={!visible}
            tabIndex={visible ? 0 : -1}
            data-testid="floating-post-button"
            data-visible={visible}
            className={`bg-brand hover:bg-brand-hover fixed right-4 z-40 flex min-h-12 items-center gap-1.5 rounded-full pr-5 pl-4 text-sm font-semibold text-white shadow-lg transition-all duration-200 ease-out motion-reduce:transition-none md:hidden ${
                visible ? 'translate-y-0 opacity-100' : 'pointer-events-none translate-y-20 opacity-0'
            }`}
            style={{ bottom: 'calc(1rem + env(safe-area-inset-bottom))' }}
        >
            <Plus className="h-5 w-5" strokeWidth={2.5} />
            Post
        </Link>
    );
}
