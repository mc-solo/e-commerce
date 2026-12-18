import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { useInitials } from '@/hooks/use-initials';
import { type User } from '@/types';

export function UserInfo({ user, showEmail = false, collapsed = false }: { user: User; showEmail?: boolean; collapsed?: boolean }) {
    const getInitials = useInitials();
    const isAuthenticated = Boolean(user);

    const displayName = isAuthenticated ? user.name || user.phone_number || user.email || 'Guest' : 'Guest';
    const avatarFallback = isAuthenticated
        ? getInitials(displayName)
        : 'G';

    return (
        <>
            <Avatar className="h-8 w-8 overflow-hidden rounded-full">
                <AvatarImage src={isAuthenticated ? user?.avatar : undefined} alt={displayName} />
                <AvatarFallback className="rounded-lg bg-neutral-200 text-black dark:bg-neutral-700 dark:text-white">
                    {avatarFallback}
                </AvatarFallback>
            </Avatar>
            {!collapsed && (
                <div className="grid flex-1 text-left text-sm leading-tight">
                    <span className="truncate font-medium">{displayName}</span>
                    {showEmail && isAuthenticated && (
                        <span className="text-muted-foreground truncate text-xs">{user?.email || user?.phone_number}</span>
                    )}
                </div>
            )}
        </>
    );
}
