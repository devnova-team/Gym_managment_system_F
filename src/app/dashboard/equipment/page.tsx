import RoleGuard from '@/features/auth/guards/RoleGuard';
import EquipmentPage from '@/features/equipment/pages/EquipmentPage';

export default function DashboardEquipmentRoute() {
    return <RoleGuard><EquipmentPage /></RoleGuard>;
}
