import { Head, Link, useForm } from '@inertiajs/react';
import { LoaderCircle } from 'lucide-react';
import { FormEventHandler } from 'react';

import InputError from '@/components/input-error';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import AuthLayout from '@/layouts/auth-layout';

interface CompleteProfileProps {
    name: string | null;
    email: string | null;
    phoneNumber: string | null;
    status?: string;
}

export default function CompleteProfile({ name, email, phoneNumber, status }: CompleteProfileProps) {
    const { data, setData, post, processing, errors } = useForm({
        name: name ?? '',
        email: email ?? '',
        phone_number: phoneNumber ?? '',
    });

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

                    {!phoneNumber && (
                        <div className="grid gap-2">
                            <Label htmlFor="phone_number">Phone number</Label>
                            <div className="relative">
                                <span className="text-muted-foreground pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-sm font-medium">
                                    +251
                                </span>
                                <Input
                                    id="phone_number"
                                    type="tel"
                                    inputMode="tel"
                                    tabIndex={2}
                                    autoComplete="tel"
                                    value={data.phone_number}
                                    onChange={(e) => setData('phone_number', e.target.value)}
                                    disabled={processing}
                                    placeholder="912 345 678"
                                    className="pl-14"
                                />
                            </div>
                            <p className="text-muted-foreground text-sm">Needed before you can post an item, so buyers can call you.</p>
                            <InputError message={errors.phone_number} />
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
                            <p className="text-muted-foreground text-sm">Optional. Helps with account recovery.</p>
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
