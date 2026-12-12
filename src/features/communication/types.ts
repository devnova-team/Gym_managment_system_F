export const SEGMENT_CATEGORIES = ['new', 'inactive', 'expiring', 'expired'] as const;

export type SegmentCategory = (typeof SEGMENT_CATEGORIES)[number];

export interface SegmentedMember {
    id: number;
    name: string;
    phone: string;
    email: string | null;
    category: SegmentCategory;
    subscription_end_date: string;
    last_attendance: string | null;
    message: string;
    whatsapp_url: string | null;
}

export type SegmentedMembersData = Record<SegmentCategory, SegmentedMember[]>;

export interface MessageTemplate {
    id: number;
    category: SegmentCategory;
    template_text: string;
}

export interface UpdateMessageTemplateInput {
    category: SegmentCategory;
    template_text: string;
}
