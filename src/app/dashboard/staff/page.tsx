import RoleGuard from '@/features/auth/guards/RoleGuard';
import StaffPage from '@/features/staff/pages/StaffPage';

export default function DashboardStaffRoute() {
    return <RoleGuard><StaffPage /></RoleGuard>;
}
