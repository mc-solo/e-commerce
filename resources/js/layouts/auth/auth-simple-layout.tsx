import AppLogo from '@/components/app-logo';
import ThemeToggle from '@/components/theme-toggle';
import { ArrowLeft } from 'lucide-react';
import { Link } from '@inertiajs/react';
import { type PropsWithChildren } from 'react';

interface AuthLayoutProps {
    name?: string;
    title?: string;
    description?: string;
}

export default function AuthSimpleLayout({ children, title, description }: PropsWithChildren<AuthLayoutProps>) {
    return (
        <div className="bg-background relative flex min-h-svh flex-col items-center justify-center gap-6 p-6 pt-20 md:p-10 md:pt-20">
            <span aria-hidden="true" className="bg-brand absolute inset-x-0 top-0 h-1.5" />
            {/* Browse as guest and the light/dark switch, visible
                on mobile and desktop on every auth page. */}
            <div className="absolute inset-x-0 top-1.5 flex items-center justify-between px-4 pt-3 sm:px-6">
                <Link
                    href={route('home')}
                    className="hover:bg-accent flex min-h-11 items-center gap-1.5 rounded-full px-3 text-sm font-medium transition-colors"
                >
                    <ArrowLeft className="h-4 w-4" />
                    Browse as guest
                </Link>
                <ThemeToggle />
            </div>
            <div className="w-full max-w-sm">
                <div className="flex flex-col gap-8">
                    <div className="flex flex-col items-center gap-4">
                        <Link href={route('home')} className="flex flex-col items-center gap-2 font-medium">
                            <AppLogo className="h-14" />
                            <span className="sr-only">{title}</span>
                        </Link>

                        <div className="space-y-2 text-center">
                            <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
                            <p className="text-muted-foreground text-center text-sm">{description}</p>
                        </div>
                    </div>
                    {children}
                </div>
            </div>
        </div>
    );
}
