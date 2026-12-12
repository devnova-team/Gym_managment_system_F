export type ReminderApiItem = {
    id: string | number;
    title: string;
    due_date: string;
    reminder_note: string | null;
    status: string;
    created_at?: string;
    updated_at?: string;
};

export type CreateReminderRequest = {
    title: string;
    due_date: string;
    reminder_note?: string;
};

export type ReminderMutationResponse = {
    success: true;
    message: string;
    data: {
        reminder: ReminderApiItem;
    };
};
