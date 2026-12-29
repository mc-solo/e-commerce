import { Head, Link, useForm } from '@inertiajs/react';
import { BadgeCheck, LoaderCircle, Send } from 'lucide-react';
import { FormEventHandler, useState } from 'react';

import TelegramLoginButton from '@/components/auth/telegram-login-button';
import InputError from '@/components/input-error';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import AuthLayout from '@/layouts/auth-layout';

interface CompleteProfileProps {
    name: string | null;
    email: string | null;
    phoneNumber: string | null;
    phoneVerified?: boolean;
    status?: string;
}

export default function CompleteProfile({ name, email, phoneNumber, phoneVerified = false, status }: CompleteProfileProps) {
    const { data, setData, post, processing, errors } = useForm({
        name: name ?? '',
        email: email ?? '',
        phone_number: phoneNumber ?? '',
    });

    const [telegramError, setTelegramError] = useState<string | null>(null);

    const submit: FormEventHandler = (e) => {
        e.preventDefault();
        post(route('profile.complete.update'));
    };

    return (
        <AuthLayout title="Finish your profile" description="A few details so buyers and sellers can reach you. You can skip and do this later.">
            <Head title="Finish your profile" />

            {status && <div className="mb-4 text-center text-sm font-medium text-green-600">{status}</div>}

            <form className="flex flex-col gap-6" onSubmit={submit}>
                <div className="grid gap-6">
                    <div className="grid gap-2">
                        <Label htmlFor="name">Your name</Label>
                        <Input
                            id="name"
                            type="text"
                            required
                            autoFocus
                            tabIndex={1}
                            autoComplete="name"
                            value={data.name}
                            onChange={(e) => setData('name', e.target.value)}
                            disabled={processing}
                            placeholder="Full name"
                        />
                        <InputError message={errors.name} />
                    </div>

                    {phoneVerified ? (
                        <div className="bg-muted flex items-center gap-2 rounded-lg px-3 py-2.5 text-sm">
                            <BadgeCheck className="h-4 w-4 shrink-0 text-green-600" />
                            <span>
                                Phone verified{phoneNumber ? `: ${phoneNumber}` : ''}. Buyers can reach you when you post.
                            </span>
                        </div>
                    ) : (
                        <div className="grid gap-2">
                            <Label>Phone number</Label>
                            <TelegramLoginButton className="h-11 w-full bg-[#229ED9] text-white hover:bg-[#1b8ac2]" onError={setTelegramError}>
                                <Send className="h-4 w-4" />
                                Share phone number with Telegram
                            </TelegramLoginButton>
                            <InputError message={telegramError ?? undefined} />
                            <p className="text-muted-foreground text-sm">
                                Needed before you can post an item, so buyers can call you. Telegram confirms the number, no code to type.
                            </p>
                        </div>
                    )}

                    {!email && (
                        <div className="grid gap-2">
                            <Label htmlFor="email">Email address</Label>
                            <Input
                                id="email"
                                type="email"
                                inputMode="email"
                                tabIndex={3}
                                autoComplete="email"
                                value={data.email}
                                onChange={(e) => setData('email', e.target.value)}
                                disabled={processing}
                                placeholder="you@example.com"
                            />
                            <p className="text-muted-foreground text-sm">Optional. For account notices. Sign-in stays with Telegram.</p>
                            <InputError message={errors.email} />
                        </div>
                    )}

                    <Button type="submit" className="mt-2 w-full" tabIndex={4} disabled={processing}>
                        {processing && <LoaderCircle className="h-4 w-4 animate-spin" />}
                        Save and continue
                    </Button>

                    <Button type="button" variant="ghost" className="w-full" asChild>
                        <Link href={route('home')}>Skip for now</Link>
                    </Button>
                </div>
            </form>
        </AuthLayout>
    );
}
