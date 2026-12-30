import { useForm } from '@inertiajs/react';
import { FormEventHandler, useRef } from 'react';

import HeadingSmall from '@/components/heading-small';
import InputError from '@/components/input-error';
import { Button } from '@/components/ui/button';
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

/**
 * Delete account. Accounts with a password confirm with it.
 * Telegram-only accounts may have no password (issue #76), so
 * they confirm by typing DELETE.
 */
export default function DeleteUser({ hasPassword = true }: { hasPassword?: boolean }) {
    const inputRef = useRef<HTMLInputElement>(null);
    const { data, setData, delete: destroy, processing, reset, errors, clearErrors } = useForm<{ password: string; confirmation: string }>({
        password: '',
        confirmation: '',
    });

    const deleteUser: FormEventHandler = (e) => {
        e.preventDefault();

        destroy(route('profile.destroy'), {
            preserveScroll: true,
            onSuccess: () => closeModal(),
            onError: () => inputRef.current?.focus(),
            onFinish: () => reset(),
        });
    };

    const closeModal = () => {
        clearErrors();
        reset();
    };

    return (
        <div className="space-y-6">
            <HeadingSmall title="Delete account" description="Delete your account and all of its resources" />
            <div className="space-y-4 rounded-lg border border-red-200/10 bg-red-700/10 p-4">
                <div className="relative space-y-0.5 text-red-100">
                    <p className="font-medium">Warning</p>
                    <p className="text-sm">Please proceed with caution, this cannot be undone.</p>
                </div>

                <Dialog>
                    <DialogTrigger asChild>
                        <Button variant="destructive">Delete account</Button>
                    </DialogTrigger>
                    <DialogContent className="rounded-3xl border-neutral-800 bg-black text-white">
                        <DialogTitle>Are you sure you want to delete your account?</DialogTitle>
                        <DialogDescription>
                            Once your account is deleted, all of its resources and data will also be permanently deleted.{' '}
                            {hasPassword
                                ? 'Please enter your password to confirm you would like to permanently delete your account.'
                                : 'Please type DELETE to confirm you would like to permanently delete your account.'}
                        </DialogDescription>
                        <form className="space-y-6" onSubmit={deleteUser}>
                            <div className="grid gap-2">
                                <Label htmlFor={hasPassword ? 'password' : 'confirmation'} className="sr-only">
                                    {hasPassword ? 'Password' : 'Type DELETE to confirm'}
                                </Label>

                                {hasPassword ? (
                                    <Input
                                        id="password"
                                        type="password"
                                        name="password"
                                        ref={inputRef}
                                        value={data.password}
                                        onChange={(e) => setData('password', e.target.value)}
                                        placeholder="Password"
                                        autoComplete="current-password"
                                    />
                                ) : (
                                    <Input
                                        id="confirmation"
                                        type="text"
                                        name="confirmation"
                                        ref={inputRef}
                                        value={data.confirmation}
                                        onChange={(e) => setData('confirmation', e.target.value)}
                                        placeholder="DELETE"
                                        autoComplete="off"
                                    />
                                )}

                                <InputError message={hasPassword ? errors.password : errors.confirmation} />
                            </div>

                            <DialogFooter className="gap-2">
                                <DialogClose asChild>
                                    <Button variant="secondary" onClick={closeModal}>
                                        Cancel
                                    </Button>
                                </DialogClose>

                                <Button variant="destructive" disabled={processing} asChild>
                                    <button type="submit">Delete account</button>
                                </Button>
                            </DialogFooter>
                        </form>
                    </DialogContent>
                </Dialog>
            </div>
        </div>
    );
}
