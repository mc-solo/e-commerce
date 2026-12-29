import AppLogoIcon from './app-logo-icon';

interface AppLogoProps {
    isCollapsed?: boolean;
    className?: string;
}

/**
 * ET COM full lockup: crimson እ mark, እጅ በእጅ wordmark, ET COM under it.
 * Dark only (issue #76), so the white-wordmark lockup is the only one
 * the app renders. public/brand/logo.svg keeps a dark wordmark for
 * light backgrounds outside the app, such as the GitHub README.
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
            <img src="/brand/logo-dark.svg?v=crimson" alt="ET COM እጅ በእጅ" draggable={false} className={`${className} w-auto select-none`} />
        </span>
    );
}
