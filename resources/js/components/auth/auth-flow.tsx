import { Head, Link, router, useForm } from '@inertiajs/react';
import { ArrowLeft, LoaderCircle, Send } from 'lucide-react';
import { FormEventHandler, useEffect, useRef, useState } from 'react';

import GoogleLoginButton, { GoogleMark } from '@/components/auth/google-login-button';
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

type Step = 'main' | 'otp' | 'set-password';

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

/**
 * One clean auth page. Continue with Telegram on top, then
 * Google, then the divider, then email and password. No
 * identifier-first step and no continue-with-email button.
 *
 * Login posts email and password straight to the login endpoint.
 * Register posts the same two fields to the register endpoint,
 * which then verifies the email with a code. The email code
 * login stays as a quiet secondary option under the form, for
 * people who forgot their password or never set one.
 */
export default function AuthFlow({
    canResetPassword = true,
    status,
    mode = 'login',
}: {
    canResetPassword?: boolean;
    status?: string;
    mode?: 'login' | 'register';
}) {
    const isRegister = mode === 'register';
    const [step, setStep] = useState<Step>('main');
    const [direction, setDirection] = useState<'forward' | 'back'>('forward');
    const [email, setEmail] = useState('');
    const [touched, setTouched] = useState(false);
    const [busy, setBusy] = useState(false);
    const [flowError, setFlowError] = useState<string | null>(null);
    const [maskedDestination, setMaskedDestination] = useState('');
    const [code, setCode] = useState('');
    const [cooldown, setCooldown] = useState(0);
    const codeInputRef = useRef<HTMLInputElement>(null);

    const form = useForm<{ login: string; identifier: string; password: string; remember: boolean }>({
        login: '',
        identifier: '',
        password: '',
        remember: false,
    });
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

    const validEmail = isValidEmail(email);
    const showEmailError = touched && email.trim().length > 0 && !validEmail;
    const canSubmit = validEmail && form.data.password.length > 0 && !form.processing;

    const goTo = (next: Step, dir: 'forward' | 'back' = 'forward') => {
        setDirection(dir);
        setFlowError(null);
        setStep(next);
    };

    const submitMain: FormEventHandler = (e) => {
        e.preventDefault();
        setTouched(true);
        if (!canSubmit) return;
        setFlowError(null);

        form.transform((data) => ({
            ...data,
            login: email.trim(),
            identifier: email.trim(),
        }));
        form.post(isRegister ? route('register') : route('login'), {
            onFinish: () => form.reset('password'),
        });
    };

    const startOtp = async (): Promise<boolean> => {
        const result = await postJson(route('auth.otp.start'), { identifier: email.trim() });
        if (!result.ok) {
            setFlowError(firstError(result.data));
            return false;
        }
        setMaskedDestination(String(result.data.masked_destination ?? ''));
        setCooldown(Number(result.data.resend_after_seconds ?? 60));
        setCode('');
        return true;
    };

    const tryCodeInstead = async () => {
        setTouched(true);
        if (!validEmail || busy) return;
        setBusy(true);
        setFlowError(null);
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
        main: isRegister
            ? { title: 'Create your account', description: 'Continue with Telegram or Google, or sign up with email' }
            : { title: 'Welcome back', description: 'Continue with Telegram or Google, or log in with email' },
        otp: {
            title: 'Enter your code',
            description: `We sent a 6-digit code to ${maskedDestination || email}`,
        },
        'set-password': {
            title: 'Create a password',
            description: 'You will use this to log in next time. At least 8 characters.',
        },
    };

    return (
        <AuthLayout title={titles[step].title} description={titles[step].description}>
            <Head title={isRegister ? 'Create account' : 'Log in'} />

            {step !== 'main' && (
                <button
                    type="button"
                    onClick={() => goTo('main', 'back')}
                    className="text-muted-foreground hover:text-foreground mb-4 flex min-h-11 items-center gap-1 text-sm transition-colors"
                >
                    <ArrowLeft className="h-4 w-4" />
                    Back
                </button>
            )}

            <div key={step} className={cn('auth-step', direction === 'back' && 'auth-step-back')}>
                {step === 'main' && (
                    <div className="flex flex-col gap-6">
                        {status && (
                            <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-center text-sm font-medium text-red-700 dark:bg-red-950 dark:text-red-200">
                                {status}
                            </p>
                        )}

                        <div className="flex flex-col gap-3">
                            <TelegramLoginButton
                                className="h-12 w-full rounded-full bg-[#229ED9] text-base font-semibold text-white hover:bg-[#1b8ac2]"
                                onError={setFlowError}
                            >
                                <Send className="h-5 w-5" />
                                Continue with Telegram
                            </TelegramLoginButton>
                            <GoogleLoginButton className="h-12 w-full rounded-full border-neutral-300 bg-white text-base font-semibold text-neutral-800 shadow-sm hover:bg-neutral-50 hover:text-neutral-900 dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-100 dark:hover:bg-neutral-800 dark:hover:text-white">
                                <GoogleMark className="h-5 w-5" />
                                Continue with Google
                            </GoogleLoginButton>
                            <p className="text-muted-foreground text-center text-sm">
                                Fastest way in. Telegram confirms your phone number, no code to type.
                            </p>
                        </div>

                        <div className="flex items-center gap-3" aria-hidden="true">
                            <span className="bg-border h-px flex-1" />
                            <span className="text-muted-foreground text-xs font-medium tracking-wide uppercase">or</span>
                            <span className="bg-border h-px flex-1" />
                        </div>

                        <form className="flex flex-col gap-5" onSubmit={submitMain} noValidate>
                            <div
                                className={cn('grid gap-2', showEmailError && '[&_input]:border-destructive')}
                                onBlur={() => setTouched(true)}
                            >
                                <Label htmlFor="email">Email address</Label>
                                <Input
                                    id="email"
                                    type="email"
                                    inputMode="email"
                                    required
                                    tabIndex={1}
                                    autoComplete="email"
                                    value={email}
                                    onChange={(e) => setEmail(e.target.value)}
                                    disabled={form.processing}
                                    placeholder="Enter your email address"
                                    className="h-12 text-base"
                                />
                                <InputError
                                    message={
                                        showEmailError
                                            ? 'Enter a valid email address.'
                                            : (form.errors.login ?? form.errors.identifier)
                                    }
                                />
                            </div>

                            <PasswordField
                                value={form.data.password}
                                onChange={(value) => form.setData('password', value)}
                                error={form.errors.password}
                                disabled={form.processing}
                                autoComplete={isRegister ? 'new-password' : 'current-password'}
                                placeholder={isRegister ? 'Create a password' : 'Enter your password'}
                                labelAction={
                                    !isRegister && canResetPassword ? (
                                        <TextLink href={route('password.request')} className="ml-auto text-sm" tabIndex={5}>
                                            Forgot password?
                                        </TextLink>
                                    ) : undefined
                                }
                            />

                            {!isRegister && (
                                <div className="flex items-center space-x-3">
                                    <Checkbox
                                        id="remember"
                                        name="remember"
                                        checked={form.data.remember}
                                        onClick={() => form.setData('remember', !form.data.remember)}
                                        tabIndex={3}
                                    />
                                    <Label htmlFor="remember">Remember me</Label>
                                </div>
                            )}

                            <InputError message={flowError ?? undefined} />

                            <Button
                                type="submit"
                                className="bg-brand hover:bg-brand-hover sticky bottom-4 h-12 w-full rounded-full text-base font-semibold text-black sm:static"
                                disabled={!canSubmit}
                            >
                                {form.processing && <LoaderCircle className="h-4 w-4 animate-spin" />}
                                {isRegister ? 'Create account' : 'Log in'}
                            </Button>
                        </form>

                        {!isRegister && (
                            <button
                                type="button"
                                onClick={tryCodeInstead}
                                disabled={busy || !validEmail}
                                className="text-muted-foreground -mt-2 min-h-11 text-sm font-medium underline-offset-4 enabled:hover:underline disabled:opacity-60"
                            >
                                {busy ? 'Sending code...' : 'No password? Get a code by email'}
                            </button>
                        )}

                        <p className="text-muted-foreground text-center text-sm">
                            {isRegister ? (
                                <>
                                    Already have an account?{' '}
                                    <Link href={route('login')} className="text-foreground font-semibold underline-offset-4 hover:underline">
                                        Log in
                                    </Link>
                                </>
                            ) : (
                                <>
                                    New to ET COM?{' '}
                                    <Link href={route('register')} className="text-foreground font-semibold underline-offset-4 hover:underline">
                                        Create an account
                                    </Link>
                                </>
                            )}
                        </p>
                    </div>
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

                            <Button
                                type="submit"
                                className="bg-brand hover:bg-brand-hover sticky bottom-4 h-12 w-full rounded-full text-base font-semibold text-black sm:static"
                                disabled={busy || code.length !== 6}
                            >
                                {busy && <LoaderCircle className="h-4 w-4 animate-spin" />}
                                Continue
                            </Button>

                            <button
                                type="button"
                                onClick={resendCode}
                                disabled={cooldown > 0 || busy}
                                className="text-muted-foreground min-h-11 text-sm font-medium underline-offset-4 enabled:hover:underline disabled:opacity-60"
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
                                placeholder="Create a password"
                            />

                            <Button
                                type="submit"
                                className="bg-brand hover:bg-brand-hover sticky bottom-4 h-12 w-full rounded-full text-base font-semibold text-black sm:static"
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
