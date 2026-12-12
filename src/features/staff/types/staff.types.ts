export type StaffRole = 'receptionist' | 'coach' | 'trainer' | 'owner';

export type StaffMember = {
    id: number;
    name: string;
    phone: string;
    email: string | null;
    role: StaffRole;
    created_at: string;
};

export type CreateStaffRequest = {
    name: string;
    phone: string;
    password: string;
    role: Extract<StaffRole, 'receptionist' | 'coach'>;
};

export type UpdateStaffRequest = Partial<Pick<StaffMember, 'name' | 'phone' | 'role'>> & {
    password?: string;
};

export type StaffListResponse = {
    success: boolean;
    message: string;
    data: { staff: StaffMember[] };
};

export type CreateStaffResponse = {
    success: boolean;
    message: string;
    data: { staff: StaffMember };
};

export type UpdateStaffResponse = CreateStaffResponse;

export type DeleteStaffResponse = {
    success: boolean;
    message: string;
};

