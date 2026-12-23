import RoleGuard from '@/features/auth/guards/RoleGuard';
import CommunicationPage from '@/features/communication/pages/CommunicationPage';

export default function DashboardCommunicationRoute() {
    return (
        <RoleGuard allowedRoles={['owner', 'receptionist']}>
            <CommunicationPage />
        </RoleGuard>
    );
}
