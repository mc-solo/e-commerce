import { Head } from '@inertiajs/react';
import { Send } from 'lucide-react';
import { useState } from 'react';

import TelegramLoginButton from '@/components/auth/telegram-login-button';
import InputError from '@/components/input-error';
import AuthLayout from '@/layouts/auth-layout';

/**
 * Telegram is the only sign-in option (issue #76). No email or
 * password form. Browse as guest stays in the auth layout header.
 * Existing accounts are matched by the verified phone number
 * Telegram shares, as before.
 */
export default function Login({ status }: { status?: string }) {
    const [telegramError, setTelegramError] = useState<string | null>(null);

    return (
        <AuthLayout title="Log in to ET COM" description="Continue with Telegram. One tap, with your verified phone number.">
            <Head title="Log in" />

            <div className="grid gap-6">
                {status && <div className="text-center text-sm font-medium text-green-600">{status}</div>}

                <TelegramLoginButton className="h-12 w-full bg-[#229ED9] text-base text-white hover:bg-[#1b8ac2]" onError={setTelegramError}>
                    <Send className="h-5 w-5" />
                    Continue with Telegram
                </TelegramLoginButton>
                <InputError message={telegramError ?? undefined} className="text-center" />

                <p className="text-muted-foreground text-center text-sm">
                    New here? Continuing with Telegram creates your account. Already have an account? Use the Telegram account with the same phone number
                    and we will match it.
                </p>
            </div>
        </AuthLayout>
    );
}
