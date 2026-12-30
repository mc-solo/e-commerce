import * as DialogPrimitive from '@radix-ui/react-dialog';
import { AlertTriangle, type LucideIcon } from 'lucide-react';
import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from 'react';

/**
 * The one custom confirmation dialog for the whole web app
 * (issue #88). Replaces every native confirm(), alert() and
 * prompt(). AMOLED black surface, crimson accent, Lucide icon,
 * Cancel plus action. Destructive actions are clearly red.
 * Esc and backdrop click cancel. Focus lands on Cancel for
 * destructive actions and on the action otherwise, so a stray
 * Enter never deletes anything.
 *
 * Usage:
 *   const { confirm, notice, promptReason } = useConfirmDialog();
 *   if (await confirm({ title: 'Delete this listing?', message: '...', confirmLabel: 'Delete', destructive: true })) { ... }
 */

export interface ConfirmOptions {
    title: string;
    message?: string;
    confirmLabel?: string;
    cancelLabel?: string;
    destructive?: boolean;
    icon?: LucideIcon;
}

export interface NoticeOptions {
    title: string;
    message?: string;
    confirmLabel?: string;
    icon?: LucideIcon;
}

export interface PromptOptions extends ConfirmOptions {
    reasonLabel?: string;
    reasonPlaceholder?: string;
}

interface PendingDialog {
    kind: 'confirm' | 'notice' | 'prompt';
    options: ConfirmOptions & { reasonLabel?: string; reasonPlaceholder?: string };
    resolve: (value: boolean | string | null) => void;
}

interface ConfirmDialogApi {
    confirm: (options: ConfirmOptions) => Promise<boolean>;
    notice: (options: NoticeOptions) => Promise<void>;
    promptReason: (options: PromptOptions) => Promise<string | null>;
}

const ConfirmDialogContext = createContext<ConfirmDialogApi | null>(null);

export function useConfirmDialog(): ConfirmDialogApi {
    const api = useContext(ConfirmDialogContext);
    if (!api) {
        throw new Error('useConfirmDialog must be used inside ConfirmDialogProvider');
    }
    return api;
}

export function ConfirmDialogProvider({ children }: { children: ReactNode }) {
    const [pending, setPending] = useState<PendingDialog | null>(null);
    const [reason, setReason] = useState('');
    const cancelRef = useRef<HTMLButtonElement>(null);
    const confirmRef = useRef<HTMLButtonElement>(null);

    const open = useCallback((kind: PendingDialog['kind'], options: PendingDialog['options']) => {
        setReason('');
        return new Promise<boolean | string | null>((resolve) => {
            setPending((current) => {
                // Never strand a previous caller: cancel it first.
                current?.resolve(current.kind === 'prompt' ? null : false);
                return { kind, options, resolve };
            });
        });
    }, []);

    const api: ConfirmDialogApi = {
        confirm: useCallback(async (options) => (await open('confirm', options)) === true, [open]),
        notice: useCallback(
            async (options) => {
                await open('notice', options);
            },
            [open],
        ),
        promptReason: useCallback(
            async (options) => {
                const value = await open('prompt', options);
                return typeof value === 'string' && value.trim() !== '' ? value.trim() : null;
            },
            [open],
        ),
    };

    const settle = (value: boolean | string | null) => {
        pending?.resolve(value);
        setPending(null);
    };

    const cancelValue = pending?.kind === 'prompt' ? null : false;
    const Icon = pending?.options.icon ?? AlertTriangle;
    const destructive = Boolean(pending?.options.destructive);
    const reasonRequired = pending?.kind === 'prompt';
    const confirmDisabled = reasonRequired && reason.trim() === '';

    return (
        <ConfirmDialogContext.Provider value={api}>
            {children}
            <DialogPrimitive.Root
                open={pending !== null}
                onOpenChange={(isOpen) => {
                    if (!isOpen) settle(cancelValue);
                }}
            >
                <DialogPrimitive.Portal>
                    <DialogPrimitive.Overlay className="data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 fixed inset-0 z-[120] bg-black/80" />
                    <DialogPrimitive.Content
                        aria-describedby={pending?.options.message ? 'confirm-dialog-message' : undefined}
                        onOpenAutoFocus={(event) => {
                            event.preventDefault();
                            if (reasonRequired) return;
                            (destructive ? cancelRef.current : confirmRef.current)?.focus();
                        }}
                        className="data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-95 fixed top-[50%] left-[50%] z-[120] w-full max-w-[calc(100%-2rem)] translate-x-[-50%] translate-y-[-50%] rounded-3xl border border-neutral-800 bg-black p-6 text-white shadow-2xl duration-200 sm:max-w-md"
                    >
                        {pending && (
                            <>
                                <div className="flex items-start gap-4">
                                    <span
                                        className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full ${
                                            destructive ? 'bg-brand text-white' : 'text-brand bg-neutral-900'
                                        }`}
                                    >
                                        <Icon className="h-5 w-5" strokeWidth={1.75} />
                                    </span>
                                    <div className="min-w-0 pt-1">
                                        <DialogPrimitive.Title className="text-lg leading-snug font-semibold tracking-tight">
                                            {pending.options.title}
                                        </DialogPrimitive.Title>
                                        {pending.options.message && (
                                            <DialogPrimitive.Description
                                                id="confirm-dialog-message"
                                                className="mt-1.5 text-sm leading-relaxed text-neutral-400"
                                            >
                                                {pending.options.message}
                                            </DialogPrimitive.Description>
                                        )}
                                    </div>
                                </div>

                                {reasonRequired && (
                                    <label className="mt-5 block">
                                        <span className="text-sm font-medium">{pending.options.reasonLabel ?? 'Reason (required)'}</span>
                                        <textarea
                                            value={reason}
                                            onChange={(e) => setReason(e.target.value)}
                                            placeholder={pending.options.reasonPlaceholder ?? 'Write the reason'}
                                            rows={3}
                                            autoFocus
                                            className="focus:border-brand focus:ring-brand/30 mt-2 w-full resize-y rounded-xl border border-neutral-800 bg-neutral-950 px-4 py-3 text-base text-white outline-none focus:ring-2"
                                        />
                                    </label>
                                )}

                                <div className="mt-6 flex gap-3">
                                    {pending.kind !== 'notice' && (
                                        <button
                                            ref={cancelRef}
                                            type="button"
                                            onClick={() => settle(cancelValue)}
                                            className="min-h-12 flex-1 rounded-full border border-neutral-700 px-5 font-medium text-white transition hover:bg-neutral-900 focus-visible:ring-2 focus-visible:ring-white/60 focus-visible:outline-none"
                                        >
                                            {pending.options.cancelLabel ?? 'Cancel'}
                                        </button>
                                    )}
                                    <button
                                        ref={confirmRef}
                                        type="button"
                                        disabled={confirmDisabled}
                                        onClick={() => settle(pending.kind === 'prompt' ? reason : true)}
                                        className={`min-h-12 flex-1 rounded-full px-5 font-semibold transition focus-visible:ring-2 focus-visible:ring-white/60 focus-visible:outline-none disabled:opacity-40 ${
                                            destructive || pending.kind === 'notice'
                                                ? 'bg-brand hover:bg-brand-hover text-white'
                                                : 'bg-white text-black hover:bg-neutral-200'
                                        }`}
                                    >
                                        {pending.options.confirmLabel ?? (pending.kind === 'notice' ? 'Got it' : 'Confirm')}
                                    </button>
                                </div>
                            </>
                        )}
                    </DialogPrimitive.Content>
                </DialogPrimitive.Portal>
            </DialogPrimitive.Root>
        </ConfirmDialogContext.Provider>
    );
}
