import AppLogoIcon from './app-logo-icon';
import { cn } from '@/lib/utils';

interface AppLogoProps {
    isCollapsed?: boolean;
}

export default function AppLogo({ isCollapsed = false }: AppLogoProps) {
    return (
        <div className={cn(
            "flex items-center",
            isCollapsed ? "justify-center" : "w-full justify-center gap-2"
        )}>
            <div className="flex aspect-square size-10 items-center justify-center rounded-md bg-white">
                <AppLogoIcon className="size-6 fill-current text-black" />
            </div>
            {!isCollapsed && (
                <div className="flex-1 text-center text-sm">
                    <span className="truncate leading-none font-semibold">ET COM</span>
                </div>
            )}
        </div>
    );
}
