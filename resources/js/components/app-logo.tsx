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
            <AppLogoIcon className="size-10 shrink-0" />
            {!isCollapsed && (
                <div className="flex-1 text-left">
                    <span className="block truncate leading-none font-semibold tracking-tight">ET COM</span>
                    <span className="text-muted-foreground mt-1 block text-[11px] leading-none font-medium tracking-[0.14em] uppercase">እጅ በእጅ</span>
                </div>
            )}
        </div>
    );
}
