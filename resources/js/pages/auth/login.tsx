import AuthFlow from '@/components/auth/auth-flow';

export default function Login({ canResetPassword, status }: { status?: string; canResetPassword: boolean }) {
    return <AuthFlow canResetPassword={canResetPassword} status={status} />;
}
