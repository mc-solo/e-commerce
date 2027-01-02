import { shouldShowListingImagePlaceholder } from '@/lib/listing-image';
import { cn } from '@/lib/utils';
import { useState, type ImgHTMLAttributes } from 'react';

interface ListingImageProps extends Omit<ImgHTMLAttributes<HTMLImageElement>, 'src' | 'onError'> {
    src?: string | null;
    /** Extra classes for the placeholder box only, e.g. when the img sizes itself intrinsically (lightbox). */
    placeholderClassName?: string;
}

/**
 * Product image with a branded broken-image fallback (issue #101).
 *
 * Valid images render exactly as a plain <img> with the caller's classes.
 * A missing or failed source swaps to an AMOLED black placeholder with the
 * crimson እ mark in the same box, so tiles never show a broken-image icon
 * and never shift layout. The placeholder is a div, not an img, so a failed
 * source cannot error again and loop; a new source is tried afresh.
 */
export function ListingImage({ src, alt = '', className, placeholderClassName, ...props }: ListingImageProps) {
    const [failedSrc, setFailedSrc] = useState<string | null>(null);

    if (shouldShowListingImagePlaceholder(src, failedSrc)) {
        return (
            <div
                role="img"
                aria-label={alt || 'Listing photo unavailable'}
                data-listing-image-placeholder=""
                className={cn('text-brand flex items-center justify-center overflow-hidden bg-black select-none', className, placeholderClassName)}
                style={{ containerType: 'inline-size' }}
            >
                <span aria-hidden="true" className="font-bold" style={{ fontSize: 'clamp(1rem, 22cqw, 3.5rem)', lineHeight: 1 }}>
                    እ
                </span>
            </div>
        );
    }

    return <img {...props} src={src ?? undefined} alt={alt} className={className} onError={() => setFailedSrc(src ?? null)} />;
}
