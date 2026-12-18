import { Mail, Phone } from 'lucide-react';

import InputError from '@/components/input-error';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { cn } from '@/lib/utils';

export type AuthChannel = 'phone' | 'email';

interface IdentifierTabsProps {
    channel: AuthChannel;
    onChannelChange: (channel: AuthChannel) => void;
    identifier: string;
    onIdentifierChange: (value: string) => void;
    error?: string;
    disabled?: boolean;
}

/**
 * Segmented Phone | Email tabs with a sliding indicator.
 * Phone is the default: most Ethiopian users have a phone, not email.
 * The identifier panel fades/slides on switch (see .auth-panel in app.css).
 */
export default function IdentifierTabs({
    channel,
    onChannelChange,
    identifier,
    onIdentifierChange,
    error,
    disabled = false,
}: IdentifierTabsProps) {
    const isPhone = channel === 'phone';

    return (
        <div className="grid gap-3">
            <div className="bg-muted relative grid grid-cols-2 rounded-full p-1" role="tablist" aria-label="Sign in with">
                <span
                    aria-hidden="true"
                    className={cn(
                        'bg-background absolute inset-y-1 left-1 w-[calc(50%-0.25rem)] rounded-full shadow-sm transition-transform duration-300 ease-out motion-reduce:transition-none',
                        !isPhone && 'translate-x-full',
                    )}
                />
                <button
                    type="button"
                    role="tab"
                    aria-selected={isPhone}
                    onClick={() => onChannelChange('phone')}
                    className={cn(
                        'relative z-10 flex items-center justify-center gap-2 rounded-full py-2 text-sm font-medium transition-colors',
                        isPhone ? 'text-foreground' : 'text-muted-foreground hover:text-foreground',
                    )}
                >
                    <Phone className="h-4 w-4" />
                    Phone
                </button>
                <button
                    type="button"
                    role="tab"
                    aria-selected={!isPhone}
                    onClick={() => onChannelChange('email')}
                    className={cn(
                        'relative z-10 flex items-center justify-center gap-2 rounded-full py-2 text-sm font-medium transition-colors',
                        !isPhone ? 'text-foreground' : 'text-muted-foreground hover:text-foreground',
                    )}
                >
                    <Mail className="h-4 w-4" />
                    Email
                </button>
            </div>

            <div key={channel} className="auth-panel grid gap-2">
                <Label htmlFor="identifier">{isPhone ? 'Phone number' : 'Email address'}</Label>
                {isPhone ? (
                    <div className="relative">
                        <span className="text-muted-foreground pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-sm font-medium">
                            +251
                        </span>
                        <Input
                            id="identifier"
                            type="tel"
                            inputMode="tel"
                            required
                            autoFocus
                            tabIndex={1}
                            autoComplete="tel"
                            value={identifier}
                            onChange={(e) => onIdentifierChange(e.target.value)}
                            disabled={disabled}
                            placeholder="912 345 678"
                            className="pl-14"
                        />
                    </div>
                ) : (
                    <Input
                        id="identifier"
                        type="email"
                        inputMode="email"
                        required
                        autoFocus
                        tabIndex={1}
                        autoComplete="email"
                        value={identifier}
                        onChange={(e) => onIdentifierChange(e.target.value)}
                        disabled={disabled}
                        placeholder="you@example.com"
                    />
                )}
                <InputError message={error} />
            </div>
        </div>
    );
}
