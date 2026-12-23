import { Eye, EyeOff } from 'lucide-react';
import { ReactNode, useState } from 'react';

import InputError from '@/components/input-error';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

interface PasswordFieldProps {
    value: string;
    onChange: (value: string) => void;
    error?: string;
    disabled?: boolean;
    autoComplete?: string;
    placeholder?: string;
    labelAction?: ReactNode;
}

export default function PasswordField({
    value,
    onChange,
    error,
    disabled = false,
    autoComplete = 'current-password',
    placeholder = 'Enter your password',
    labelAction,
}: PasswordFieldProps) {
    const [visible, setVisible] = useState(false);

    return (
        <div className="grid gap-2">
            <div className="flex items-center">
                <Label htmlFor="password">Password</Label>
                {labelAction}
            </div>
            <div className="relative">
                <Input
                    id="password"
                    type={visible ? 'text' : 'password'}
                    required
                    tabIndex={2}
                    autoComplete={autoComplete}
                    value={value}
                    onChange={(e) => onChange(e.target.value)}
                    disabled={disabled}
                    placeholder={placeholder}
                    className="h-12 pr-11 text-base"
                />
                <button
                    type="button"
                    onClick={() => setVisible((current) => !current)}
                    aria-label={visible ? 'Hide password' : 'Show password'}
                    className="text-muted-foreground hover:text-foreground absolute top-1/2 right-3 -translate-y-1/2 transition-colors"
                    tabIndex={-1}
                >
                    {visible ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
            </div>
            <InputError message={error} />
        </div>
    );
}
