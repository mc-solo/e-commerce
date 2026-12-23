import { router, usePage } from '@inertiajs/react';
import { MouseEventHandler, ReactNode, useEffect, useRef, useState } from 'react';

import { Button } from '@/components/ui/button';
import type { SharedData } from '@/types';

/**
 * Continue with Telegram via Telegram's official Login library
 * popup (https://core.telegram.org/bots/telegram-login). The popup
 * returns an ID token, which is posted to the server and verified
 * there; the decoded user object is never trusted.
 *
 * If the library script cannot load or Telegram.Login is
 * unavailable, the button falls back to the manual OIDC redirect
 * flow at route('auth.telegram'), which is also the plain href so
 * the button still works without JavaScript.
 */

interface TelegramLoginResult {
    id_token?: string;
    user?: Record<string, unknown>;
    error?: string;
}

interface TelegramLoginOptions {
    client_id: number;
    scope: Array<'profile' | 'phone' | 'write'>;
    nonce?: string;
}

declare global {
    interface Window {
        Telegram?: {
            Login?: {
                auth: (options: TelegramLoginOptions, callback: (data: TelegramLoginResult) => void) => void;
            };
        };
    }
}

const SCRIPT_SRC = 'https://oauth.telegram.org/js/telegram-login.js?6';

let scriptPromise: Promise<boolean> | null = null;

function loadTelegramLoginScript(): Promise<boolean> {
    if (window.Telegram?.Login) {
        return Promise.resolve(true);
    }

    scriptPromise ??= new Promise<boolean>((resolve) => {
        const script = document.createElement('script');
        script.src = SCRIPT_SRC;
        script.async = true;
        script.onload = () => resolve(Boolean(window.Telegram?.Login));
        script.onerror = () => {
            scriptPromise = null;
            resolve(false);
        };
        document.head.appendChild(script);
    });

    return scriptPromise;
}

async function postIdToken(idToken: string): Promise<{ ok: boolean; data: Record<string, unknown> }> {
    const xsrf = document.cookie
        .split('; ')
        .find((row) => row.startsWith('XSRF-TOKEN='))
        ?.split('=')[1];

    const response = await fetch(route('auth.telegram.token'), {
        method: 'POST',
        credentials: 'same-origin',
        headers: {
            'Content-Type': 'application/json',
            Accept: 'application/json',
            ...(xsrf ? { 'X-XSRF-TOKEN': decodeURIComponent(xsrf) } : {}),
        },
        body: JSON.stringify({ id_token: idToken }),
    });

    const data = (await response.json().catch(() => ({}))) as Record<string, unknown>;
    return { ok: response.ok, data };
}

function firstError(data: Record<string, unknown>): string {
    const errors = data.errors as Record<string, string[]> | undefined;
    if (errors) {
        const first = Object.values(errors)[0];
        if (first?.[0]) return first[0];
    }
    return typeof data.message === 'string' ? data.message : 'Telegram login did not complete. Please try again.';
}

export default function TelegramLoginButton({
    className,
    children,
    onError,
}: {
    className?: string;
    children: ReactNode;
    onError?: (message: string) => void;
}) {
    const { telegram } = usePage<SharedData>().props;
    const [libraryReady, setLibraryReady] = useState(false);
    const [busy, setBusy] = useState(false);
    const nonceRef = useRef<string | null>(telegram?.nonce ?? null);

    useEffect(() => {
        if (telegram?.nonce) {
            nonceRef.current = telegram.nonce;
        }
    }, [telegram?.nonce]);

    useEffect(() => {
        if (!telegram?.client_id) return;

        let cancelled = false;
        loadTelegramLoginScript().then((ready) => {
            if (!cancelled) setLibraryReady(ready);
        });

        return () => {
            cancelled = true;
        };
    }, [telegram?.client_id]);

    const handleClick: MouseEventHandler<HTMLAnchorElement> = (event) => {
        if (busy) {
            event.preventDefault();
            return;
        }

        const clientId = telegram?.client_id;

        // Library unavailable: let the plain link run the manual
        // redirect flow as fallback.
        if (!clientId || !libraryReady || !window.Telegram?.Login) {
            return;
        }

        event.preventDefault();
        setBusy(true);

        window.Telegram.Login.auth(
            {
                client_id: clientId,
                scope: ['profile', 'phone'],
                ...(nonceRef.current ? { nonce: nonceRef.current } : {}),
            },
            async (data) => {
                if (data.error || !data.id_token) {
                    setBusy(false);
                    onError?.(data.error ?? 'Telegram login was cancelled. Please try again.');
                    return;
                }

                try {
                    const result = await postIdToken(data.id_token);

                    if (!result.ok) {
                        if (typeof result.data.nonce === 'string') {
                            nonceRef.current = result.data.nonce;
                        }
                        setBusy(false);
                        onError?.(firstError(result.data));
                        return;
                    }

                    router.visit(String(result.data.redirect ?? route('home')));
                } catch {
                    setBusy(false);
                    onError?.('Telegram login did not complete. Please try again.');
                }
            },
        );
    };

    return (
        <Button asChild className={className}>
            <a href={route('auth.telegram')} onClick={handleClick} aria-busy={busy}>
                {children}
            </a>
        </Button>
    );
}
