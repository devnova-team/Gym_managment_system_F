import RoleGuard from '@/features/auth/guards/RoleGuard';
import StorePage from '@/features/store/pages/StorePage';

export default function DashboardStoreRoute() {
    return <RoleGuard><StorePage /></RoleGuard>;
}
