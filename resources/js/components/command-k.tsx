import { Command } from 'lucide-react';

// ⌘K is drawn as vectors, never font glyphs, on every platform by design.
// Both Ctrl+K and Cmd+K open the palette. Font fallback made the ⌘ ink sit
// off-center inside the pill (measured +1.4px right, -0.4px up), and the
// font K ink was only ~14.5px tall against the Command vector's 16px, with
// its top and bottom floating above the ⌘. The K below is drawn on the same
// 24-unit grid at the same scale as the Lucide Command icon (19px box,
// strokeWidth 2.2, round caps/joins), so both glyphs share one stroke
// weight and one ink height, and the pair centers by ink, not by font box.
function VectorK({ height }: { height: number }) {
    return (
        <svg
            width={(16 * height) / 24}
            height={height}
            viewBox="0 0 16 24"
            fill="none"
            stroke="currentColor"
            strokeWidth={2.2}
            strokeLinecap="round"
            strokeLinejoin="round"
            className="shrink-0"
            aria-hidden="true"
        >
            <path d="M2.2 3v18" />
            <path d="M14.4 3 3.4 11.6 14.8 21" />
        </svg>
    );
}

export function CommandK({ small = false }: { small?: boolean }) {
    if (small) {
        return (
            <span className="inline-flex items-center justify-center gap-[3px]">
                <Command size={11} strokeWidth={2.2} className="shrink-0" />
                <VectorK height={11} />
            </span>
        );
    }
    return (
        <span className="inline-flex h-8 -translate-x-[0.5px] -translate-y-[0.5px] items-center justify-center gap-[10px]">
            <Command size={19} strokeWidth={2.2} className="shrink-0" />
            <VectorK height={19} />
        </span>
    );
}
