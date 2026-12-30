import { Head } from '@inertiajs/react';
import { Send, Sparkles } from 'lucide-react';
import { useState } from 'react';

import TelegramLoginButton from '@/components/auth/telegram-login-button';
import { useConfirmDialog } from '@/components/confirm-dialog';
import InputError from '@/components/input-error';
import AuthLayout from '@/layouts/auth-layout';

/** Official multicolor Google G mark. */
function GoogleMark() {
    return (
        <svg className="h-5 w-5 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
            <path
                fill="#4285F4"
                d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"
            />
            <path
                fill="#34A853"
                d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.1C3.26 21.3 7.31 24 12 24z"
            />
            <path fill="#FBBC05" d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.61H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.39l3.98-3.1z" />
            <path
                fill="#EA4335"
                d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.61l3.98 3.1C6.22 6.86 8.87 4.75 12 4.75z"
            />
        </svg>
    );
}

/**
 * Telegram is the working sign-in option. Google sits below it,
 * same height and radius, and is configured later (issue #88):
 * tapping it shows a coming soon notice and stays on this page.
 * No OAuth route is attempted. Browse as guest stays in the
 * auth layout header. Existing accounts are matched by the
 * verified phone number Telegram shares, as before.
 */
export default function Login({ status, google_coming_soon = true }: { status?: string; google_coming_soon?: boolean }) {
    const [telegramError, setTelegramError] = useState<string | null>(null);
    const { notice } = useConfirmDialog();

    const googleComingSoon = () => {
        void notice({
            title: 'Google sign-in is coming soon',
            message: 'We are still setting it up. For now, continue with Telegram. It takes one tap and uses your verified phone number.',
            confirmLabel: 'Got it',
            icon: Sparkles,
        });
    };

    return (
        <AuthLayout title="Log in to ET COM" description="Continue with Telegram. One tap, with your verified phone number.">
            <Head title="Log in" />

            <div className="grid gap-6">
                {status && <div className="text-center text-sm font-medium text-green-600">{status}</div>}

                <div className="grid gap-3">
                    <TelegramLoginButton className="h-12 w-full bg-[#229ED9] text-base text-white hover:bg-[#1b8ac2]" onError={setTelegramError}>
                        <Send className="h-5 w-5" />
                        Continue with Telegram
                    </TelegramLoginButton>
                    {google_coming_soon && (
                    <button
                        type="button"
                        onClick={googleComingSoon}
                        className="inline-flex h-12 w-full items-center justify-center gap-2.5 rounded-full bg-white text-base font-medium text-neutral-900 transition hover:bg-neutral-100 focus-visible:ring-2 focus-visible:ring-white/70 focus-visible:outline-none"
                    >
                        <GoogleMark />
                        Continue with Google
                    </button>
                    )}
                </div>
                <InputError message={telegramError ?? undefined} className="text-center" />

                <p className="text-muted-foreground text-center text-sm">
                    New here? Continuing with Telegram creates your account. Already have an account? Use the Telegram account with the same phone number
                    and we will match it.
                </p>
            </div>
        </AuthLayout>
    );
}
