/**
 * Marketplace search limit, mirrored from the server rule in
 * app/Support/ProductFilters.php (issue #99). The web search bar
 * and the Ctrl K command palette share one autocomplete input, so
 * capping here caps both. The server stays the backstop and
 * rejects a longer q with 422.
 */

export const SEARCH_MAX_LENGTH = 50;

/** Hard cap: typing or pasting past 50 characters stops at 50. */
export function capSearchQuery(value: string): string {
    return [...value].slice(0, SEARCH_MAX_LENGTH).join('');
}
