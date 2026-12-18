import AuthFlow from '@/components/auth/auth-flow';

export default function Login({ canResetPassword }: { status?: string; canResetPassword: boolean }) {
    return <AuthFlow canResetPassword={canResetPassword} />;
}
