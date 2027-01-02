import { shouldShowListingImagePlaceholder } from '@/lib/listing-image';
import { cn } from '@/lib/utils';
import { useState, type ImgHTMLAttributes } from 'react';

interface ListingImageProps extends Omit<ImgHTMLAttributes<HTMLImageElement>, 'src' | 'onError'> {
    src?: string | null;
    /** Extra classes for the placeholder box only, e.g. when the img sizes itself intrinsically (lightbox). */
    placeholderClassName?: string;
}

/**
 * Product image with a branded broken-image fallback (issues #101, #103).
 *
 * Valid images render exactly as a plain <img> with the caller's classes.
 * A missing or failed source swaps to a dark card placeholder with
 * "ET COM" centered in muted white with "item" smaller at the
 * bottom-center of the card, also in a shade of white, in the same
 * box, so tiles never show a broken-image icon and never shift layout.
 * The placeholder is a div, not an img, so a failed source cannot error
 * again and loop; a new source is tried afresh.
 *
 * Type scales with the box via container query units, so the wordmark
 * stays proportioned from 48px thumbnails to the detail gallery.
 */
export function ListingImage({ src, alt = '', className, placeholderClassName, ...props }: ListingImageProps) {
    const [failedSrc, setFailedSrc] = useState<string | null>(null);

    if (shouldShowListingImagePlaceholder(src, failedSrc)) {
        return (
            <div
                role="img"
                aria-label={alt || 'Listing photo unavailable'}
                data-listing-image-placeholder=""
                className={cn('relative flex items-center justify-center overflow-hidden bg-neutral-900 select-none', className, placeholderClassName)}
                style={{ containerType: 'inline-size' }}
            >
                <span
                    aria-hidden="true"
                    className="leading-none whitespace-nowrap text-white/40"
                    style={{
                        fontFamily: "'Archivo Black', 'Instrument Sans', ui-sans-serif, system-ui, sans-serif",
                        fontSize: 'clamp(0.5rem, 12.5cqw, 3.25rem)',
                        letterSpacing: '0.02em',
                    }}
                >
                    ET COM
                </span>
                <span
                    aria-hidden="true"
                    className="absolute left-1/2 -translate-x-1/2 leading-none whitespace-nowrap text-white/35"
                    style={{
                        fontFamily: "'Archivo Black', 'Instrument Sans', ui-sans-serif, system-ui, sans-serif",
                        fontSize: 'clamp(0.375rem, 5.5cqw, 1.375rem)',
                        letterSpacing: '0.08em',
                        bottom: 'clamp(0.25rem, 4.5cqw, 1.25rem)',
                    }}
                >
                    item
                </span>
            </div>
        );
    }

    return <img {...props} src={src ?? undefined} alt={alt} className={className} onError={() => setFailedSrc(src ?? null)} />;
}
