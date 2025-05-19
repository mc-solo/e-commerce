// src/pages/users/components/UserForm.tsx
import { useForm } from '@inertiajs/react';
import { DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Button } from "@radix-ui/themes";
import { useEffect } from 'react';
import { Role, User, UserFormData } from '@/types';
import { X } from 'lucide-react';

interface UserFormProps {
    user?: User;
    roles: Role[];
    onClose: () => void;
    isEdit?: boolean;
}

export default function UserForm({ user, roles, onClose, isEdit = false }: UserFormProps) {
    const { data, setData, post, put, processing, errors, reset } = useForm<UserFormData>({
        name: '',
        email: '',
        phone: '',
        password: '',
        password_confirmation: '',
        role_id: '',
    });

    useEffect(() => {
        if (isEdit && user) {
            setData({
                name: user.name,
                email: user.email,
                phone: user.phone_number ? String(user.phone_number) : '',
                password: '',
                password_confirmation: '',
                role_id: user.roles?.[0]?.id ? String(user.roles[0].id) : '',
            });
        }
    }, [isEdit, user, setData]);

    const submit = (e: React.FormEvent) => {
        e.preventDefault();
        if (isEdit && user) {
            put(route('users.update', user.id), {
                onSuccess: () => {
                    onClose();
                    reset();
                },
            });
        } else {
            post(route('users.store'), {
                onSuccess: () => {
                    onClose();
                    reset();
                },
            });
        }
    };

    return (
        <DialogContent className="sm:max-w-[425px]">
            <DialogHeader>
                <DialogTitle>{isEdit ? 'Edit User' : 'Add New User'}</DialogTitle>
                <button
                    onClick={onClose}
                    className="absolute right-4 top-4 rounded-sm opacity-70 ring-offset-background transition-opacity hover:opacity-100 focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2 disabled:pointer-events-none"
                >
                    <X className="h-4 w-4" />
                </button>
            </DialogHeader>
            <form onSubmit={submit} className="space-y-4">
                <div className="space-y-2">
                    <Label htmlFor="name">Full Name</Label>
                    <Input
                        id="name"
                        value={data.name}
                        onChange={(e) => setData('name', e.target.value)}
                        placeholder="Abebe Kebede"
                    />
                    {errors.name && <p className="text-sm font-medium text-destructive">{errors.name}</p>}
                </div>
                <div className="space-y-2">
                    <Label htmlFor="phone">Phone Number</Label>
                    <Input
                        id="phone"
                        type="phone"
                        value={data.phone}
                        onChange={(e) => setData('phone', e.target.value)}
                        placeholder="+251912345678"
                    />
                    {errors.phone && <p className="text-sm font-medium text-destructive">{errors.phone}</p>}
                </div>
                <div className="space-y-2">
                    <Label htmlFor="email">Email</Label>
                    <Input
                        id="email"
                        type="email"
                        value={data.email}
                        onChange={(e) => setData('email', e.target.value)}
                        placeholder="user@example.com"
                    />
                    {errors.email && <p className="text-sm font-medium text-destructive">{errors.email}</p>}
                </div>
                <div className="space-y-2">
                    <Label htmlFor="role">Role</Label>
                    <select
                        id="role"
                        value={data.role_id}
                        onChange={(e) => setData('role_id', e.target.value)}
                        className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                        <option value="">Select a role</option>
                        {roles.map((role) => (
                            <option key={role.id} value={role.id}>
                                {role.name}
                            </option>
                        ))}
                    </select>
                    {errors.role_id && <p className="text-sm font-medium text-destructive">{errors.role_id}</p>}
                </div>

                <div className="space-y-2">
                    <Label htmlFor="password">
                        {isEdit ? 'New Password (leave blank to keep current)' : 'Password'}
                    </Label>
                    <Input
                        id="password"
                        type="password"
                        value={data.password}
                        onChange={(e) => setData('password', e.target.value)}
                        placeholder="••••••••"
                    />
                    {errors.password && <p className="text-sm font-medium text-destructive">{errors.password}</p>}
                </div>

                <div className="space-y-2">
                    <Label htmlFor="password_confirmation">
                        {isEdit ? 'Confirm New Password' : 'Confirm Password'}
                    </Label>
                    <Input
                        id="password_confirmation"
                        type="password"
                        value={data.password_confirmation}
                        onChange={(e) => setData('password_confirmation', e.target.value)}
                        placeholder="••••••••"
                    />
                </div>

                <div className="flex justify-end gap-2 pt-2">
                    <Button
                        type="button"
                        variant="outline"
                        onClick={onClose}
                    >
                        Cancel
                    </Button>
                    <Button type="submit" disabled={processing}>
                        {processing
                            ? isEdit
                                ? 'Updating...'
                                : 'Adding...'
                            : isEdit
                                ? 'Update User'
                                : 'Add User'}
                    </Button>
                </div>
            </form>
        </DialogContent>
    );
}