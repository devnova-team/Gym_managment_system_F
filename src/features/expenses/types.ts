export const EXPENSE_CATEGORIES = ['rent', 'salaries', 'bills', 'maintenance', 'other'] as const;

export type ExpenseCategory = (typeof EXPENSE_CATEGORIES)[number];

export type Expense = {
    id: number | string;
    gym_id: number | string;
    category: ExpenseCategory;
    amount: string;
    expense_date: string;
    notes: string | null;
    created_at: string;
    updated_at: string;
};

export type ExpenseListLinks = Record<string, string | null>;

export type ExpenseListMeta = {
    current_page: number;
    last_page: number;
    per_page: number;
    total: number;
    [key: string]: unknown;
};

export type ExpenseListResponse = {
    data: Expense[];
    links: ExpenseListLinks;
    meta: ExpenseListMeta;
};

export type CreateExpenseResponse = {
    data: Expense;
    success: boolean;
    message: string;
};

export type MonthlyExpenseSummaryResponse = {
    month: string;
    total_expenses: number;
    categories: Record<string, string>;
};

export type CreateExpenseInput = {
    category: ExpenseCategory;
    amount: number;
    expense_date: string;
    notes?: string;
};
