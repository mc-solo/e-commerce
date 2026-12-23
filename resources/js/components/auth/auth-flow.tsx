import { Head, router, useForm } from '@inertiajs/react';
import { ArrowLeft, LoaderCircle, Mail, Send } from 'lucide-react';
import { FormEventHandler, useEffect, useRef, useState } from 'react';

import PasswordField from '@/components/auth/password-field';
import TelegramLoginButton from '@/components/auth/telegram-login-button';
import InputError from '@/components/input-error';
import TextLink from '@/components/text-link';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import AuthLayout from '@/layouts/auth-layout';
import { cn } from '@/lib/utils';

type Step = 'identifier' | 'password' | 'otp' | 'set-password';

function isValidEmail(value: string): boolean {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());
}

async function postJson(url: string, body: Record<string, unknown>): Promise<{ ok: boolean; status: number; data: Record<string, unknown> }> {
    const xsrf = document.cookie
        .split('; ')
        .find((row) => row.startsWith('XSRF-TOKEN='))
        ?.split('=')[1];

    const response = await fetch(url, {
        method: 'POST',
        credentials: 'same-origin',
        headers: {
            'Content-Type': 'application/json',
            Accept: 'application/json',
            ...(xsrf ? { 'X-XSRF-TOKEN': decodeURIComponent(xsrf) } : {}),
        },
        body: JSON.stringify(body),
    });

    const data = (await response.json().catch(() => ({}))) as Record<string, unknown>;
    return { ok: response.ok, status: response.status, data };
}

function firstError(data: Record<string, unknown>): string {
    const errors = data.errors as Record<string, string[]> | undefined;
    if (errors) {
        const first = Object.values(errors)[0];
        if (first?.[0]) return first[0];
    }
    return typeof data.message === 'string' ? data.message : 'Something went wrong. Please try again.';
}

export default function AuthFlow({ canResetPassword = true, status }: { canResetPassword?: boolean; status?: string }) {
    const [step, setStep] = useState<Step>('identifier');
    const [direction, setDirection] = useState<'forward' | 'back'>('forward');
    const [identifier, setIdentifier] = useState('');
    const [touched, setTouched] = useState(false);
    const [busy, setBusy] = useState(false);
    const [flowError, setFlowError] = useState<string | null>(null);
    const [maskedDestination, setMaskedDestination] = useState('');
    const [code, setCode] = useState('');
    const [cooldown, setCooldown] = useState(0);
    const [exists, setExists] = useState(false);
    const codeInputRef = useRef<HTMLInputElement>(null);

    const passwordForm = useForm({ login: '', password: '', remember: false });
    const setPasswordForm = useForm({ password: '' });

    useEffect(() => {
        if (cooldown <= 0) return;
        const timer = setInterval(() => setCooldown((value) => Math.max(0, value - 1)), 1000);
        return () => clearInterval(timer);
    }, [cooldown]);

    useEffect(() => {
        if (step === 'otp') {
            codeInputRef.current?.focus();
        }
    }, [step]);

    const valid = isValidEmail(identifier);
    // Only scold after the user typed something and left the field.
    // An empty field stays clean: the disabled Continue button
    // already says what is missing.
    const showIdentifierError = touched && identifier.trim().length > 0 && !valid;

    const goTo = (next: Step, dir: 'forward' | 'back' = 'forward') => {
        setDirection(dir);
        setFlowError(null);
        setStep(next);
    };

    const startOtp = async (): Promise<boolean> => {
        const result = await postJson(route('auth.otp.start'), { identifier: identifier.trim() });
        if (!result.ok) {
            setFlowError(firstError(result.data));
            return false;
        }
        setMaskedDestination(String(result.data.masked_destination ?? ''));
        setCooldown(Number(result.data.resend_after_seconds ?? 60));
        setCode('');
        return true;
    };

    const continueFromIdentifier: FormEventHandler = async (e) => {
        e.preventDefault();
        setTouched(true);
        if (!valid || busy) return;

        setBusy(true);
        setFlowError(null);
        try {
            const check = await postJson(route('auth.identifier-check'), { identifier: identifier.trim() });
            if (!check.ok) {
                setFlowError(firstError(check.data));
                return;
            }

            const accountExists = Boolean(check.data.exists);
            setExists(accountExists);
            setMaskedDestination(String(check.data.masked_destination ?? ''));

            if (accountExists) {
                passwordForm.setData('login', identifier.trim());
                goTo('password');
            } else if (await startOtp()) {
                goTo('otp');
            }
        } finally {
            setBusy(false);
        }
    };

    const submitPassword: FormEventHandler = (e) => {
        e.preventDefault();
        passwordForm.post(route('login'), {
            onFinish: () => passwordForm.reset('password'),
        });
    };

    const tryAnotherWay = async () => {
        if (busy) return;
        setBusy(true);
        try {
            if (await startOtp()) {
                goTo('otp');
            }
        } finally {
            setBusy(false);
        }
    };

    const submitCode: FormEventHandler = async (e) => {
        e.preventDefault();
        if (code.length !== 6 || busy) return;

        setBusy(true);
        setFlowError(null);
        try {
            const result = await postJson(route('auth.otp.verify'), { code });
            if (!result.ok) {
                setFlowError(firstError(result.data));
                return;
            }

            if (result.data.next === 'set-password') {
                goTo('set-password');
                return;
            }

            router.visit(String(result.data.redirect ?? route('home')));
        } finally {
            setBusy(false);
        }
    };

    const resendCode = async () => {
        if (cooldown > 0 || busy) return;
        setBusy(true);
        try {
            await startOtp();
        } finally {
            setBusy(false);
        }
    };

    const submitSetPassword: FormEventHandler = async (e) => {
        e.preventDefault();
        if (busy) return;

        setBusy(true);
        setFlowError(null);
        try {
            const result = await postJson(route('auth.set-password'), { password: setPasswordForm.data.password });
            if (!result.ok) {
                setFlowError(firstError(result.data));
                return;
            }
            router.visit(String(result.data.redirect ?? route('home')));
        } finally {
            setBusy(false);
        }
    };

    const titles: Record<Step, { title: string; description: string }> = {
        identifier: {
            title: 'Log in or sign up',
            description: 'Continue with Telegram, or use your email',
        },
        password: {
            title: 'Welcome back',
            description: `Enter your password for ${maskedDestination || identifier}`,
        },
        otp: {
            title: exists ? 'Enter your code' : 'Confirm your email',
            description: `We sent a 6-digit code to ${maskedDestination || identifier}`,
        },
        'set-password': {
            title: 'Create a password',
            description: 'You will use this to log in next time. At least 8 characters.',
        },
    };

    return (
        <AuthLayout title={titles[step].title} description={titles[step].description}>
            <Head title="Log in or sign up" />

            {step !== 'identifier' && (
                <button
                    type="button"
                    onClick={() => goTo(step === 'set-password' ? 'otp' : 'identifier', 'back')}
                    className="text-muted-foreground hover:text-foreground mb-4 flex items-center gap-1 text-sm transition-colors"
                >
                    <ArrowLeft className="h-4 w-4" />
                    Back
                </button>
            )}

            <div
                key={step}
                className={cn('auth-step', direction === 'back' && 'auth-step-back')}
            >
                {step === 'identifier' && (
                    <div className="flex flex-col gap-6">
                        {status && <p className="text-center text-sm font-medium text-red-600">{status}</p>}

                        <TelegramLoginButton
                            className="h-12 w-full rounded-full bg-[#229ED9] text-base font-semibold text-white hover:bg-[#1b8ac2]"
                            onError={setFlowError}
                        >
                            <Send className="h-5 w-5" />
                            Continue with Telegram
                        </TelegramLoginButton>
                        <p className="text-muted-foreground -mt-3 text-center text-sm">
                            Fastest way in. Telegram confirms your phone number, no code to type.
                        </p>

                        <div className="flex items-center gap-3" aria-hidden="true">
                            <span className="bg-border h-px flex-1" />
                            <span className="text-muted-foreground text-xs font-medium tracking-wide uppercase">or</span>
                            <span className="bg-border h-px flex-1" />
                        </div>

                        <form className="flex flex-col gap-6" onSubmit={continueFromIdentifier} noValidate>
                            <div
                                className={cn('grid gap-2', showIdentifierError && '[&_input]:border-destructive')}
                                onBlur={() => setTouched(true)}
                            >
                                <Label htmlFor="identifier">Email address</Label>
                                <Input
                                    id="identifier"
                                    type="email"
                                    inputMode="email"
                                    required
                                    tabIndex={1}
                                    autoComplete="email"
                                    value={identifier}
                                    onChange={(e) => setIdentifier(e.target.value)}
                                    disabled={busy}
                                    placeholder="you@example.com"
                                />
                                <InputError message={showIdentifierError ? 'Enter a valid email address.' : undefined} />
                            </div>

                            <InputError message={flowError ?? undefined} />

                            <Button
                                type="submit"
                                variant="outline"
                                className="sticky bottom-4 h-12 w-full rounded-full text-base sm:static"
                                disabled={!valid || busy}
                            >
                                {busy ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Mail className="h-4 w-4" />}
                                Continue with email
                            </Button>

                            <p className="text-muted-foreground text-center text-sm">
                                New here? We will create your account after verifying your email.
                            </p>
                        </form>
                    </div>
                )}

                {step === 'password' && (
                    <form className="flex flex-col gap-6" onSubmit={submitPassword}>
                        <div className="grid gap-6">
                            <PasswordField
                                value={passwordForm.data.password}
                                onChange={(value) => passwordForm.setData('password', value)}
                                error={passwordForm.errors.password ?? passwordForm.errors.login}
                                disabled={passwordForm.processing}
                                labelAction={
                                    canResetPassword ? (
                                        <TextLink href={route('password.request')} className="ml-auto text-sm" tabIndex={5}>
                                            Forgot password?
                                        </TextLink>
                                    ) : undefined
                                }
                            />

                            <div className="flex items-center space-x-3">
                                <Checkbox
                                    id="remember"
                                    name="remember"
                                    checked={passwordForm.data.remember}
                                    onClick={() => passwordForm.setData('remember', !passwordForm.data.remember)}
                                    tabIndex={3}
                                />
                                <Label htmlFor="remember">Remember me</Label>
                            </div>

                            <Button type="submit" className="sticky bottom-4 h-12 w-full text-base sm:static" disabled={passwordForm.processing}>
                                {passwordForm.processing && <LoaderCircle className="h-4 w-4 animate-spin" />}
                                Log in
                            </Button>

                            <button
                                type="button"
                                onClick={tryAnotherWay}
                                disabled={busy}
                                className="text-sm font-medium underline-offset-4 hover:underline"
                            >
                                {busy ? 'Sending code...' : 'Try another way: get a code by email'}
                            </button>
                            <InputError message={flowError ?? undefined} />
                        </div>
                    </form>
                )}

                {step === 'otp' && (
                    <form className="flex flex-col gap-6" onSubmit={submitCode}>
                        <div className="grid gap-6">
                            <div className="grid gap-2">
                                <Label htmlFor="code">6-digit code</Label>
                                <Input
                                    id="code"
                                    ref={codeInputRef}
                                    type="text"
                                    inputMode="numeric"
                                    autoComplete="one-time-code"
                                    pattern="[0-9]{6}"
                                    maxLength={6}
                                    required
                                    value={code}
                                    onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                                    disabled={busy}
                                    placeholder="123456"
                                    className="h-12 text-center text-lg tracking-[0.5em]"
                                />
                                <InputError message={flowError ?? undefined} />
                            </div>

                            <Button type="submit" className="sticky bottom-4 h-12 w-full text-base sm:static" disabled={busy || code.length !== 6}>
                                {busy && <LoaderCircle className="h-4 w-4 animate-spin" />}
                                Continue
                            </Button>

                            <button
                                type="button"
                                onClick={resendCode}
                                disabled={cooldown > 0 || busy}
                                className="text-muted-foreground text-sm font-medium underline-offset-4 enabled:hover:underline disabled:opacity-60"
                            >
                                {cooldown > 0 ? `Resend code in ${cooldown}s` : 'Resend code'}
                            </button>
                        </div>
                    </form>
                )}

                {step === 'set-password' && (
                    <form className="flex flex-col gap-6" onSubmit={submitSetPassword}>
                        <div className="grid gap-6">
                            <PasswordField
                                value={setPasswordForm.data.password}
                                onChange={(value) => setPasswordForm.setData('password', value)}
                                error={flowError ?? undefined}
                                disabled={busy}
                                autoComplete="new-password"
                            />

                            <Button
                                type="submit"
                                className="sticky bottom-4 h-12 w-full text-base sm:static"
                                disabled={busy || setPasswordForm.data.password.length < 8}
                            >
                                {busy && <LoaderCircle className="h-4 w-4 animate-spin" />}
                                Create account
                            </Button>
                        </div>
                    </form>
                )}
            </div>
        </AuthLayout>
    );
}
