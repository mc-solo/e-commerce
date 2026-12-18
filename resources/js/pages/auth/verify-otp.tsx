import { Head, router, useForm } from '@inertiajs/react';
import { LoaderCircle, Mail, MessageSquareText } from 'lucide-react';
import { FormEventHandler, useEffect, useState } from 'react';

import InputError from '@/components/input-error';
import TextLink from '@/components/text-link';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import AuthLayout from '@/layouts/auth-layout';

type Channel = 'email' | 'sms';

export default function VerifyOtp({
    email,
    phoneNumber,
    defaultChannel,
    status,
}: {
    email: string | null;
    phoneNumber: string | null;
    defaultChannel?: Channel;
    status?: string;
}) {
    const [channel, setChannel] = useState<Channel>(defaultChannel ?? (phoneNumber ? 'sms' : 'email'));
    const [sentTo, setSentTo] = useState<Channel | null>(null);
    const [cooldown, setCooldown] = useState(0);
    const [sending, setSending] = useState(false);
    const [sendError, setSendError] = useState<string | null>(null);

    const { data, setData, post, processing, errors } = useForm({
        code: '',
    });

    useEffect(() => {
        if (cooldown <= 0) return;
        const timer = setInterval(() => setCooldown((value) => Math.max(0, value - 1)), 1000);
        return () => clearInterval(timer);
    }, [cooldown]);

    const sendCode = (selected: Channel) => {
        setSending(true);
        setSendError(null);
        router.post(
            route('otp.send'),
            { channel: selected },
            {
                preserveScroll: true,
                onSuccess: () => {
                    setSentTo(selected);
                    setCooldown(60);
                },
                onError: (pageErrors) => {
                    setSendError(pageErrors.channel ?? 'We could not send your code right now. Please try again.');
                },
                onFinish: () => setSending(false),
            },
        );
    };

    const chooseChannel = (selected: Channel) => {
        setChannel(selected);
        setSendError(null);
    };

    const submit: FormEventHandler = (e) => {
        e.preventDefault();
        post(route('otp.confirm'));
    };

    const destination = channel === 'email' ? email : phoneNumber;

    return (
        <AuthLayout
            title="Verify your account"
            description="We will send a 6-digit code to your email or phone. Enter it below to finish creating your account."
        >
            <Head title="Verify your account" />

            <div className="grid gap-6">
                <div className="grid grid-cols-2 gap-2" role="tablist" aria-label="Code delivery channel">
                    <Button
                        type="button"
                        variant={channel === 'email' ? 'default' : 'outline'}
                        onClick={() => chooseChannel('email')}
                        disabled={!email}
                    >
                        <Mail className="h-4 w-4" />
                        Email
                    </Button>
                    <Button
                        type="button"
                        variant={channel === 'sms' ? 'default' : 'outline'}
                        onClick={() => chooseChannel('sms')}
                        disabled={!phoneNumber}
                    >
                        <MessageSquareText className="h-4 w-4" />
                        SMS
                    </Button>
                </div>

                {!phoneNumber && (
                    <p className="text-muted-foreground text-center text-sm">
                        SMS is available when you add a phone number. For now, verify by email.
                    </p>
                )}
                {!email && (
                    <p className="text-muted-foreground text-center text-sm">
                        Email is available when you add an email address. For now, verify by SMS.
                    </p>
                )}

                <div className="grid gap-2 text-center">
                    <p className="text-muted-foreground text-sm">
                        {sentTo === channel
                            ? `Code sent to ${destination}. It expires in 10 minutes.`
                            : `Send the code to ${destination}.`}
                    </p>
                    {status === 'code-sent' && sentTo === channel && (
                        <p className="text-sm font-medium text-green-600">A new code is on its way.</p>
                    )}
                    <Button
                        type="button"
                        variant="secondary"
                        onClick={() => sendCode(channel)}
                        disabled={sending || cooldown > 0}
                    >
                        {sending && <LoaderCircle className="h-4 w-4 animate-spin" />}
                        {cooldown > 0
                            ? `Resend code in ${cooldown}s`
                            : sentTo === channel
                              ? 'Resend code'
                              : 'Send code'}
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
                            className="text-center text-lg tracking-[0.5em]"
                        />
                        <InputError message={errors.code} />
                    </div>

                    <Button type="submit" className="w-full" disabled={processing || data.code.length !== 6}>
                        {processing && <LoaderCircle className="h-4 w-4 animate-spin" />}
                        Verify and continue
                    </Button>
                </form>

                <TextLink href={route('logout')} method="post" className="mx-auto block text-sm">
                    Log out
                </TextLink>
            </div>
        </AuthLayout>
    );
}
