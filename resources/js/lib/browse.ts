import { router } from '@inertiajs/react';

/**
 * Navigate to the marketplace root with browse parameters
 * (category, subcategory, search, filters).
 *
 * On the root page itself this is a partial reload of just the
 * listing props, so the sidebar and scroll state stay put. From
 * any other page (watchlist, sales insights, product detail,
 * settings) it is a full visit to /, because those pages do not
 * have the listing props a partial reload asks for. That partial
 * reload from the wrong page is what made sidebar links feel
 * dead outside the home page.
 */
export function goBrowse(params: Record<string, string | number>, currentPath: string): void {
    if (currentPath === '/') {
        router.get('/', params, {
            preserveState: true,
            preserveScroll: false,
            only: ['products', 'pagination', 'search', 'filters'],
        });
    } else {
        router.get('/', params, { preserveScroll: false });
    }
}
