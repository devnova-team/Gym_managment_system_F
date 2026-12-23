import { PublicAuthGate } from '@/features/auth/guards/AuthGate';
import FeatureLoginPage from '@/features/auth/pages/LoginPage';

export default function LoginPage() {
    return (
        <PublicAuthGate>
            <FeatureLoginPage />
        </PublicAuthGate>
    );
}
