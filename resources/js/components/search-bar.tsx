import { router } from '@inertiajs/react';
import { Clock, Command, LayoutGrid, LoaderCircle, Search, Trash2, X } from 'lucide-react';
import React, { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

interface SuggestionProduct {
    id: number;
    slug?: string | null;
    public_id?: string | null;
    url?: string | null;
    title: string;
    brand: string | null;
    price: number;
    thumb_url: string | null;
    category: string | null;
}

interface SuggestionCategory {
    id: number;
    name: string;
    slug: string | null;
}

interface SuggestionsResponse {
    suggestions: string[];
    products: SuggestionProduct[];
    categories: SuggestionCategory[];
}

type Row =
    | { kind: 'recent'; label: string }
    | { kind: 'suggestion'; label: string }
    | { kind: 'product'; product: SuggestionProduct }
    | { kind: 'category'; category: SuggestionCategory };

// ⌘ is the symbol everywhere, on every platform, by design.
// Both Ctrl+K and Cmd+K open the palette.
// The ⌘ is the Lucide Command vector, not a font glyph: font fallback made
// the glyph ink sit off-center inside the pill (measured +1.4px right,
// -0.4px up). The vector plus a -0.5px optical shift centers the ink
// exactly in the container (measured 0.0px vertical, ~0.1px horizontal).
function CommandK({ small = false }: { small?: boolean }) {
    if (small) {
        return (
            <span className="inline-flex items-center justify-center gap-[3px]">
                <Command size={11} strokeWidth={2.2} className="shrink-0" />
                <span className="inline-flex items-center justify-center text-[11px] leading-none font-medium">K</span>
            </span>
        );
    }
    return (
        <span className="inline-flex h-8 -translate-x-[0.5px] items-center justify-center gap-[10px]">
            <Command size={19} strokeWidth={2.2} className="shrink-0" />
            <span className="inline-flex h-8 items-center justify-center text-[22px] leading-none font-medium">K</span>
        </span>
    );
}

const RECENT_KEY = 'etcom:recent-searches';
const MAX_RECENT = 8;

function loadRecent(): string[] {
    try {
        const raw = localStorage.getItem(RECENT_KEY);
        const parsed = raw ? JSON.parse(raw) : [];
        return Array.isArray(parsed) ? parsed.filter((v) => typeof v === 'string').slice(0, MAX_RECENT) : [];
    } catch {
        return [];
    }
}

function saveRecent(term: string) {
    const clean = term.trim();
    if (!clean) return;
    const next = [clean, ...loadRecent().filter((v) => v.toLowerCase() !== clean.toLowerCase())].slice(0, MAX_RECENT);
    try {
        localStorage.setItem(RECENT_KEY, JSON.stringify(next));
    } catch {
        // storage unavailable, search still works
    }
}

/** Bold the predictive part, keep what the user typed regular (Amazon/Baymard). */
function Highlighted({ text, query }: { text: string; query: string }) {
    const idx = text.toLowerCase().indexOf(query.trim().toLowerCase());
    if (idx === -1 || !query.trim()) return <span className="font-semibold">{text}</span>;
    return (
        <span>
            <span className="font-semibold">{text.slice(0, idx)}</span>
            <span>{text.slice(idx, idx + query.trim().length)}</span>
            <span className="font-semibold">{text.slice(idx + query.trim().length)}</span>
        </span>
    );
}

interface AutocompleteProps {
    initial?: string;
    autoFocus?: boolean;
    large?: boolean;
    onNavigate?: () => void;
    showShortcutHint?: boolean;
}

export function SearchAutocomplete({ initial = '', autoFocus = false, large = false, onNavigate, showShortcutHint = false }: AutocompleteProps) {
    const [query, setQuery] = useState(initial);
    const [open, setOpen] = useState(false);
    const [recent, setRecent] = useState<string[]>([]);
    const [data, setData] = useState<SuggestionsResponse | null>(null);
    const [loading, setLoading] = useState(false);
    const [failed, setFailed] = useState(false);
    const [active, setActive] = useState(-1);
    const inputRef = useRef<HTMLInputElement>(null);
    const abortRef = useRef<AbortController | null>(null);
    const listId = useId();

    const trimmed = query.trim();
    const showRecent = open && trimmed.length === 0 && recent.length > 0;
    const showResults = open && trimmed.length >= 2;

    const rows = useMemo<Row[]>(() => {
        if (showRecent) return recent.map((label) => ({ kind: 'recent', label }));
        if (!showResults || !data) return [];
        return [
            ...data.suggestions.slice(0, 5).map((label): Row => ({ kind: 'suggestion', label })),
            ...data.products.slice(0, 5).map((product): Row => ({ kind: 'product', product })),
            ...data.categories.map((category): Row => ({ kind: 'category', category })),
        ];
    }, [showRecent, showResults, data, recent]);

    useEffect(() => {
        if (autoFocus) inputRef.current?.focus();
    }, [autoFocus]);

    // Fetch suggestions: 120ms debounce, cancel stale, keep previous
    // results visible while loading so the panel never flickers.
    useEffect(() => {
        if (trimmed.length < 2) {
            setData(null);
            setFailed(false);
            return;
        }
        const timer = setTimeout(async () => {
            abortRef.current?.abort();
            const controller = new AbortController();
            abortRef.current = controller;
            setLoading(true);
            try {
                const res = await fetch(`/api/v1/search/suggestions?q=${encodeURIComponent(trimmed)}`, {
                    signal: controller.signal,
                    headers: { Accept: 'application/json' },
                });
                if (!res.ok) throw new Error(String(res.status));
                const json = (await res.json()) as SuggestionsResponse;
                setData(json);
                setFailed(false);
                setActive(-1);
            } catch (err) {
                if ((err as Error).name !== 'AbortError') setFailed(true);
            } finally {
                if (!controller.signal.aborted) setLoading(false);
            }
        }, 120);
        return () => clearTimeout(timer);
    }, [trimmed]);

    const close = useCallback(() => {
        setOpen(false);
        setActive(-1);
    }, []);

    const submitSearch = useCallback(
        (term: string) => {
            const clean = term.trim();
            if (!clean) return;
            saveRecent(clean);
            setQuery(clean);
            close();
            onNavigate?.();
            // Keep active filters when searching from the header.
            const params = new URLSearchParams(window.location.search);
            const kept: Record<string, string> = {};
            for (const key of ['category_id', 'subcategory_id', 'location', 'min_price', 'max_price', 'condition', 'sort']) {
                const v = params.get(key);
                if (v) kept[key] = v;
            }
            router.get('/home', { ...kept, q: clean, page: 1 }, { preserveState: true, preserveScroll: false, only: ['products', 'pagination', 'search', 'filters'] });
        },
        [close, onNavigate],
    );

    const selectRow = useCallback(
        (row: Row) => {
            if (row.kind === 'product') {
                saveRecent(row.product.title);
                close();
                onNavigate?.();
                router.visit(row.product.url || `/products/${row.product.slug || row.product.id}`);
            } else if (row.kind === 'category') {
                // Whole category: every subcategory under it, with the
                // typed query kept as the search term.
                saveRecent(trimmed);
                close();
                onNavigate?.();
                const params = new URLSearchParams(window.location.search);
                const kept: Record<string, string> = {};
                for (const key of ['location', 'min_price', 'max_price', 'condition', 'sort']) {
                    const v = params.get(key);
                    if (v) kept[key] = v;
                }
                router.get(
                    '/home',
                    { ...kept, q: trimmed, category_id: row.category.id, page: 1 },
                    { preserveState: true, preserveScroll: false, only: ['products', 'pagination', 'search', 'filters'] },
                );
            } else {
                submitSearch(row.label);
            }
        },
        [close, onNavigate, submitSearch, trimmed],
    );

    const onKeyDown = (e: React.KeyboardEvent) => {
        if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
            e.preventDefault();
            if (!open) setOpen(true);
            if (rows.length === 0) return;
            setActive((prev) => {
                const next = e.key === 'ArrowDown' ? prev + 1 : prev - 1;
                if (next >= rows.length) return -1;
                if (next < -1) return rows.length - 1;
                return next;
            });
        } else if (e.key === 'Enter') {
            e.preventDefault();
            if (active >= 0 && rows[active]) selectRow(rows[active]);
            else submitSearch(query);
        } else if (e.key === 'Escape') {
            close();
            inputRef.current?.blur();
        } else if (e.key === 'Tab') {
            close();
        }
    };

    const rowClass = (index: number) =>
        `flex w-full cursor-pointer items-center gap-3 px-4 text-left ${large ? 'min-h-14 py-2.5' : 'min-h-12 py-2'} ${
            index === active ? 'bg-accent text-accent-foreground' : ''
        }`;

    let rowIndex = -1;
    const nextIndex = () => ++rowIndex;

    const panelVisible = showRecent || showResults;

    return (
        <div className="relative w-full">
            <div className="relative">
                <Search className="text-muted-foreground pointer-events-none absolute top-1/2 left-3 h-5 w-5 -translate-y-1/2" />
                <input
                    ref={inputRef}
                    type="text"
                    role="combobox"
                    aria-expanded={panelVisible}
                    aria-controls={listId}
                    aria-activedescendant={active >= 0 ? `${listId}-option-${active}` : undefined}
                    aria-autocomplete="list"
                    aria-label="Search products"
                    value={query}
                    onChange={(e) => {
                        setQuery(e.target.value);
                        setOpen(true);
                        setActive(-1);
                    }}
                    onFocus={() => {
                        setRecent(loadRecent());
                        setOpen(true);
                    }}
                    onBlur={() => setTimeout(close, 150)}
                    onKeyDown={onKeyDown}
                    placeholder="Search products and brands"
                    className={`border-input bg-background focus:ring-ring w-full rounded-full border pr-20 pl-10 focus:ring-2 focus:outline-none ${
                        large ? 'h-14 text-lg' : 'h-11 text-base'
                    }`}
                />
                {loading && <LoaderCircle className="text-muted-foreground absolute top-1/2 right-12 h-5 w-5 -translate-y-1/2 animate-spin" />}
                {query && (
                    <button
                        type="button"
                        aria-label="Clear search"
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={() => {
                            setQuery('');
                            inputRef.current?.focus();
                        }}
                        className="text-muted-foreground hover:text-foreground absolute top-1/2 right-3 -translate-y-1/2"
                    >
                        <X className="h-5 w-5" />
                    </button>
                )}
                {showShortcutHint && !query && (
                    <kbd
                        aria-hidden="true"
                        className="bg-brand pointer-events-none absolute top-1/2 right-3 hidden h-8 -translate-y-1/2 items-center justify-center rounded-full px-3 text-black md:inline-flex"
                    >
                        <CommandK />
                    </kbd>
                )}
            </div>

            {panelVisible && (
                <div
                    id={listId}
                    role="listbox"
                    className="bg-popover text-popover-foreground border-border absolute right-0 left-0 z-50 mt-2 max-h-[70vh] overflow-y-auto rounded-2xl border shadow-2xl ring-1 ring-black/10"
                >
                    <div className={loading && data ? 'opacity-60 transition-opacity' : ''}>
                        {showRecent && (
                            <div className="py-2">
                                <div className="flex items-center justify-between px-4 py-1">
                                    <span className="text-muted-foreground text-xs font-semibold tracking-wide uppercase">Recent searches</span>
                                    <button
                                        type="button"
                                        onMouseDown={(e) => e.preventDefault()}
                                        onClick={() => {
                                            localStorage.removeItem(RECENT_KEY);
                                            setRecent([]);
                                        }}
                                        className="text-muted-foreground hover:text-foreground inline-flex items-center gap-1 text-xs"
                                    >
                                        <Trash2 className="h-3.5 w-3.5" /> Clear
                                    </button>
                                </div>
                                {recent.map((label) => {
                                    const i = nextIndex();
                                    return (
                                        <button
                                            key={label}
                                            id={`${listId}-option-${i}`}
                                            role="option"
                                            aria-selected={i === active}
                                            type="button"
                                            onMouseDown={(e) => e.preventDefault()}
                                            onMouseEnter={() => setActive(i)}
                                            onClick={() => selectRow({ kind: 'recent', label })}
                                            className={rowClass(i)}
                                        >
                                            <Clock className="text-muted-foreground h-4 w-4 shrink-0" />
                                            <span className="truncate">{label}</span>
                                        </button>
                                    );
                                })}
                            </div>
                        )}

                        {showResults && !data && loading && (
                            <div className="animate-pulse space-y-3 p-4" aria-hidden="true">
                                {Array.from({ length: 4 }).map((_, i) => (
                                    <div key={i} className="flex items-center gap-3">
                                        <div className="bg-muted h-12 w-12 rounded-lg" />
                                        <div className="flex-1 space-y-2">
                                            <div className="bg-muted h-3 w-2/3 rounded" />
                                            <div className="bg-muted h-3 w-1/3 rounded" />
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}

                        {showResults && data && rows.length === 0 && (
                            <p className="text-muted-foreground px-4 py-5 text-sm">
                                No suggestions for “<strong>{trimmed}</strong>”. Press Enter to search anyway.
                            </p>
                        )}

                        {showResults && failed && (
                            <p className="text-muted-foreground px-4 py-5 text-sm">Suggestions unavailable. Press Enter to search.</p>
                        )}

                        {showResults && data && data.suggestions.length > 0 && (
                            <div className="py-2">
                                {data.suggestions.slice(0, 5).map((label) => {
                                    const i = nextIndex();
                                    return (
                                        <button
                                            key={label}
                                            id={`${listId}-option-${i}`}
                                            role="option"
                                            aria-selected={i === active}
                                            type="button"
                                            onMouseDown={(e) => e.preventDefault()}
                                            onMouseEnter={() => setActive(i)}
                                            onClick={() => selectRow({ kind: 'suggestion', label })}
                                            className={rowClass(i)}
                                        >
                                            <Search className="text-muted-foreground h-4 w-4 shrink-0" />
                                            <span className="truncate">
                                                <Highlighted text={label} query={trimmed} />
                                            </span>
                                        </button>
                                    );
                                })}
                            </div>
                        )}

                        {showResults && data && data.products.length > 0 && (
                            <div className="border-border border-t py-2">
                                <div className="text-muted-foreground px-4 py-1 text-xs font-semibold tracking-wide uppercase">Products</div>
                                {data.products.slice(0, 5).map((product) => {
                                    const i = nextIndex();
                                    return (
                                        <button
                                            key={product.id}
                                            id={`${listId}-option-${i}`}
                                            role="option"
                                            aria-selected={i === active}
                                            type="button"
                                            onMouseDown={(e) => e.preventDefault()}
                                            onMouseEnter={() => setActive(i)}
                                            onClick={() => selectRow({ kind: 'product', product })}
                                            className={rowClass(i)}
                                        >
                                            {product.thumb_url ? (
                                                <img src={product.thumb_url} alt="" className="h-12 w-12 shrink-0 rounded-lg object-cover" loading="lazy" />
                                            ) : (
                                                <div className="bg-muted flex h-12 w-12 shrink-0 items-center justify-center rounded-lg">
                                                    <Search className="text-muted-foreground h-5 w-5" />
                                                </div>
                                            )}
                                            <span className="min-w-0 flex-1">
                                                <span className="block truncate font-medium">{product.title}</span>
                                                <span className="text-muted-foreground block truncate text-sm">
                                                    {[product.brand, product.category].filter(Boolean).join(' · ')}
                                                </span>
                                            </span>
                                            <span className="text-primary shrink-0 font-bold">ETB {product.price.toLocaleString()}</span>
                                        </button>
                                    );
                                })}
                            </div>
                        )}

                        {showResults && data && data.categories.length > 0 && (
                            <div className="border-border border-t py-2">
                                {data.categories.map((category) => {
                                    const i = nextIndex();
                                    return (
                                        <button
                                            key={category.id}
                                            id={`${listId}-option-${i}`}
                                            role="option"
                                            aria-selected={i === active}
                                            type="button"
                                            onMouseDown={(e) => e.preventDefault()}
                                            onMouseEnter={() => setActive(i)}
                                            onClick={() => selectRow({ kind: 'category', category })}
                                            className={rowClass(i)}
                                        >
                                            <LayoutGrid className="text-muted-foreground h-4 w-4 shrink-0" />
                                            <span className="truncate">
                                                {trimmed} <span className="text-primary font-medium">in {category.name}</span>
                                            </span>
                                        </button>
                                    );
                                })}
                            </div>
                        )}
                    </div>
                </div>
            )}
        </div>
    );
}

/** macOS-style keycap: light face, bottom edge shadow. Brand variant is the orange ⌘K chip. */
function KeyCap({ children, brand = false }: { children: React.ReactNode; brand?: boolean }) {
    return (
        <kbd
            className={
                brand
                    ? 'bg-brand inline-flex min-w-5 items-center justify-center rounded-[5px] px-1.5 py-0.5 text-[11px] leading-none font-medium text-black shadow-[0_1px_0_rgba(0,0,0,0.18),inset_0_-1px_0_rgba(0,0,0,0.12)]'
                    : 'inline-flex min-w-5 items-center justify-center rounded-[5px] border border-black/10 bg-white/90 px-1 py-0.5 text-[11px] leading-none font-medium text-black/60 shadow-[0_1px_0_rgba(0,0,0,0.18),inset_0_-1px_0_rgba(0,0,0,0.12)] dark:border-white/15 dark:bg-white/10 dark:text-white/70'
            }
        >
            {children}
        </kbd>
    );
}

/** ⌘K command palette, macOS Spotlight style. Ctrl+K and Cmd+K both open it. */
function CommandPalette({ open, onClose }: { open: boolean; onClose: () => void }) {
    useEffect(() => {
        if (!open) return;
        const onKey = (e: KeyboardEvent) => {
            if (e.key === 'Escape') onClose();
        };
        document.addEventListener('keydown', onKey);
        document.body.style.overflow = 'hidden';
        return () => {
            document.removeEventListener('keydown', onKey);
            document.body.style.overflow = '';
        };
    }, [open, onClose]);

    if (!open) return null;

    return createPortal(
        <div className="fixed inset-0 z-[100] flex items-start justify-center px-4 pt-[12vh]" role="dialog" aria-modal="true" aria-label="Search">
            <div className="absolute inset-0 bg-black/25" onClick={onClose} />
            <div
                className="command-palette-panel relative w-full max-w-xl rounded-[20px] border border-white/50 bg-white/80 p-3 text-black shadow-[0_24px_70px_rgba(0,0,0,0.35)] ring-1 ring-black/10 backdrop-blur-xl backdrop-saturate-150 dark:border-white/15 dark:bg-black/70 dark:text-white"
                style={{ fontFamily: '-apple-system, BlinkMacSystemFont, "SF Pro Text", "Helvetica Neue", Arial, sans-serif' }}
            >
                <SearchAutocomplete autoFocus large onNavigate={onClose} />
                <div className="flex items-center gap-4 px-2 pt-3 pb-1 text-[11px] text-black/50 dark:text-white/50">
                    <span className="inline-flex items-center gap-1">
                        <KeyCap brand>
                            <CommandK small />
                        </KeyCap>{' '}
                        search
                    </span>
                    <span className="inline-flex items-center gap-1">
                        <KeyCap>↑</KeyCap>
                        <KeyCap>↓</KeyCap> navigate
                    </span>
                    <span className="inline-flex items-center gap-1">
                        <KeyCap>↵</KeyCap> select
                    </span>
                    <span className="inline-flex items-center gap-1">
                        <KeyCap>esc</KeyCap> close
                    </span>
                </div>
            </div>
        </div>,
        document.body,
    );
}

interface SearchBoxProps {
    initial?: string;
}

let paletteMounts = 0;

const SearchBox: React.FC<SearchBoxProps> = ({ initial = '' }) => {
    const [paletteOpen, setPaletteOpen] = useState(false);
    const [ownsPalette, setOwnsPalette] = useState(false);

    // Header renders SearchBox twice (mobile + desktop); only the
    // first instance owns the global ⌘K palette so it opens once.
    useEffect(() => {
        paletteMounts += 1;
        setOwnsPalette(paletteMounts === 1);
        return () => {
            paletteMounts -= 1;
        };
    }, []);

    useEffect(() => {
        if (!ownsPalette) return;
        const onKey = (e: KeyboardEvent) => {
            const isPaletteShortcut = (e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k';
            if (isPaletteShortcut) {
                e.preventDefault();
                setPaletteOpen((prev) => !prev);
                return;
            }
            // "/" focuses search like GitHub, unless already typing somewhere.
            if (e.key === '/' && !e.ctrlKey && !e.metaKey && !e.altKey) {
                const target = e.target as HTMLElement;
                const typing = target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable;
                if (!typing) {
                    e.preventDefault();
                    setPaletteOpen(true);
                }
            }
        };
        document.addEventListener('keydown', onKey);
        return () => document.removeEventListener('keydown', onKey);
    }, [ownsPalette]);

    return (
        <>
            <SearchAutocomplete initial={initial} showShortcutHint />
            {ownsPalette && <CommandPalette open={paletteOpen} onClose={() => setPaletteOpen(false)} />}
        </>
    );
};

export default SearchBox;
