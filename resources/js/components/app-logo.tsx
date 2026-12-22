import AppLogoIcon from './app-logo-icon';

interface AppLogoProps {
    isCollapsed?: boolean;
    className?: string;
}

/**
 * ET COM full lockup: orange እ mark, እጅ በእጅ wordmark, ET COM under it.
 * Owner-supplied brand set in public/brand/. Light wordmark in light mode,
 * white wordmark in dark mode; the .dark class is set before first paint in
 * app.blade.php, so the correct version shows with no flash.
 */
export default function AppLogo({ isCollapsed = false, className = 'h-10' }: AppLogoProps) {
    if (isCollapsed) {
        return (
            <span className="flex items-center justify-center">
                <AppLogoIcon className="size-10" />
                <span className="sr-only">ET COM እጅ በእጅ</span>
            </span>
        );
    }

    return (
        <span className="flex items-center">
            <img
                src="/brand/logo.svg"
                alt="ET COM እጅ በእጅ"
                draggable={false}
                className={`${className} w-auto select-none dark:hidden`}
            />
            <img
                src="/brand/logo-dark.svg"
                alt=""
                aria-hidden="true"
                draggable={false}
                className={`hidden ${className} w-auto select-none dark:block`}
            />
        </span>
    );
}
