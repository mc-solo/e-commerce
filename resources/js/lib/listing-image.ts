/**
 * Decide whether a listing image should render the branded placeholder
 * instead of an <img> (issue #101).
 *
 * - No source at all: placeholder, never a broken-image icon.
 * - The current source already failed once: placeholder. The placeholder
 *   is not an <img>, so it cannot fire another error and loop.
 * - A different source than the one that failed (gallery navigation, a
 *   replaced photo): try loading again instead of staying stuck.
 */
export function shouldShowListingImagePlaceholder(src: string | null | undefined, failedSrc: string | null): boolean {
    return !src || src === failedSrc;
}
