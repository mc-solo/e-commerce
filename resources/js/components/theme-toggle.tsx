import { useAppearance } from '@/hooks/use-appearance';
import { Moon, Sun } from 'lucide-react';
import { useEffect, useState } from 'react';

/**
 * Light and dark switch for the auth pages, wired to the same
 * appearance system as settings: localStorage plus the
 * appearance cookie, so the choice persists everywhere.
 */
export default function ThemeToggle() {
    const { appearance, updateAppearance } = useAppearance();
    const [isDark, setIsDark] = useState(false);

    useEffect(() => {
        const sync = () => setIsDark(document.documentElement.classList.contains('dark'));
        sync();
        const observer = new MutationObserver(sync);
        observer.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
        return () => observer.disconnect();
    }, [appearance]);

    return (
        <button
            type="button"
            onClick={() => updateAppearance(isDark ? 'light' : 'dark')}
            aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
            aria-pressed={isDark}
            className="border-border bg-card hover:bg-accent flex min-h-11 min-w-11 items-center justify-center rounded-full border transition-colors"
        >
            {isDark ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
        </button>
    );
}
