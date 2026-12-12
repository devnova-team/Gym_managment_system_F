import RoleGuard from '@/shared/auth/RoleGuard';
import CommunicationPage from '@/features/communication/pages/CommunicationPage';

export default function DashboardCommunicationRoute() {
    return (
        <RoleGuard allowedRoles={['owner', 'receptionist']}>
            <CommunicationPage />
        </RoleGuard>
    );
}
