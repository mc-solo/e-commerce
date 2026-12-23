import { Head, router, useForm } from '@inertiajs/react';
import { LoaderCircle, Mail, Send } from 'lucide-react';
import { FormEventHandler, useEffect, useState } from 'react';

import TelegramLoginButton from '@/components/auth/telegram-login-button';
import InputError from '@/components/input-error';
import TextLink from '@/components/text-link';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import AuthLayout from '@/layouts/auth-layout';

export default function VerifyOtp({ email, status }: { email: string | null; status?: string }) {
    const [sent, setSent] = useState(false);
    const [cooldown, setCooldown] = useState(0);
    const [sending, setSending] = useState(false);
    const [sendError, setSendError] = useState<string | null>(null);
    const [telegramError, setTelegramError] = useState<string | null>(null);

    const { data, setData, post, processing, errors } = useForm({
        code: '',
    });

    useEffect(() => {
        if (cooldown <= 0) return;
        const timer = setInterval(() => setCooldown((value) => Math.max(0, value - 1)), 1000);
        return () => clearInterval(timer);
    }, [cooldown]);

    const sendCode = () => {
        setSending(true);
        setSendError(null);
        router.post(
            route('otp.send'),
            { channel: 'email' },
            {
                preserveScroll: true,
                onSuccess: () => {
                    setSent(true);
                    setCooldown(60);
                },
                onError: (pageErrors) => {
                    setSendError(pageErrors.channel ?? 'We could not send your code right now. Please try again.');
                },
                onFinish: () => setSending(false),
            },
        );
    };

    const submit: FormEventHandler = (e) => {
        e.preventDefault();
        post(route('otp.confirm'));
    };

    return (
        <AuthLayout
            title="Verify your account"
            description={
                email
                    ? 'We will send a 6-digit code to your email. Enter it below to finish creating your account.'
                    : 'Continue with Telegram to verify your phone number and finish creating your account.'
            }
        >
            <Head title="Verify your account" />

            <div className="grid gap-6">
                <TelegramLoginButton className="h-12 w-full bg-[#229ED9] text-base text-white hover:bg-[#1b8ac2]" onError={setTelegramError}>
                    <Send className="h-5 w-5" />
                    Continue with Telegram
                </TelegramLoginButton>
                <InputError message={telegramError ?? undefined} />

                {email && (
                    <>
                        <div className="flex items-center gap-3" aria-hidden="true">
                            <span className="bg-border h-px flex-1" />
                            <span className="text-muted-foreground text-xs font-medium tracking-wide uppercase">or verify by email</span>
                            <span className="bg-border h-px flex-1" />
                        </div>

                        <div className="grid gap-2 text-center">
                            <p className="text-muted-foreground text-sm">
                                {sent ? `Code sent to ${email}. It expires in 10 minutes.` : `Send the code to ${email}.`}
                            </p>
                            {status === 'code-sent' && sent && <p className="text-sm font-medium text-green-600">A new code is on its way.</p>}
                            <Button type="button" variant="secondary" onClick={sendCode} disabled={sending || cooldown > 0}>
                                {sending ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Mail className="h-4 w-4" />}
                                {cooldown > 0 ? `Resend code in ${cooldown}s` : sent ? 'Resend code' : 'Send code'}
                            </Button>
                            <InputError message={sendError ?? undefined} />
                        </div>

                        <form className="flex flex-col gap-6" onSubmit={submit}>
                            <div className="grid gap-2">
                                <Label htmlFor="code">6-digit code</Label>
                                <Input
                                    id="code"
                                    type="text"
                                    inputMode="numeric"
                                    autoComplete="one-time-code"
                                    pattern="[0-9]{6}"
                                    maxLength={6}
                                    required
                                    autoFocus
                                    value={data.code}
                                    onChange={(e) => setData('code', e.target.value.replace(/\D/g, '').slice(0, 6))}
                                    disabled={processing}
                                    placeholder="123456"
                                    className="h-12 text-center text-lg tracking-[0.5em]"
                                />
                                <InputError message={errors.code} />
                            </div>

                            <Button type="submit" className="w-full" disabled={processing || data.code.length !== 6}>
                                {processing && <LoaderCircle className="h-4 w-4 animate-spin" />}
                                Verify and continue
                            </Button>
                        </form>
                    </>
                )}

                <TextLink href={route('logout')} method="post" className="mx-auto block text-sm">
                    Log out
                </TextLink>
            </div>
        </AuthLayout>
    );
}
