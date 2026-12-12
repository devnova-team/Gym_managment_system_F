export type EquipmentMaintenanceStatus = 'overdue' | 'due_soon' | 'ok' | null;

export type Equipment = {
    id: string | number;
    name: string;
    purchase_date: string | null;
    last_maintenance_date: string | null;
    next_maintenance_due: string | null;
    maintenance_status: EquipmentMaintenanceStatus;
    created_at: string;
    updated_at: string;
};

export type CreateEquipmentRequest = {
    name: string;
    purchase_date?: string | null;
    last_maintenance_date?: string | null;
    next_maintenance_due?: string | null;
};

export type UpdateEquipmentRequest = Partial<CreateEquipmentRequest>;

export type EquipmentListResponse = {
    success: true;
    message: string;
    data: { equipment: Equipment[] };
};

export type EquipmentMutationResponse = {
    success: true;
    message: string;
    data: { equipment: Equipment };
};

export type DeleteEquipmentResponse = {
    success: true;
    message: string;
    data?: null;
};
