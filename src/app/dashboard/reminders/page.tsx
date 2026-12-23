import RoleGuard from '@/features/auth/guards/RoleGuard';
import RemindersPage from '@/features/reminders/pages/RemindersPage';

export default function DashboardRemindersRoute() {
    return <RoleGuard><RemindersPage /></RoleGuard>;
}
