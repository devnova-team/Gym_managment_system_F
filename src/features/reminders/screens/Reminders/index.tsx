'use client';

import { useMemo, useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import {
    useCreateReminderMutation,
    useRemindersQuery,
    
} from '@/features/reminders/api/remindersQueries';
import type { ReminderApiItem} from '@/features/reminders/types'
import { useAutoReminderSync } from '@/features/reminders/hooks/useAutoReminderSync';
import { isRealCalendarDate } from '@/shared/utils/date';

type StatusFilter = 'all' | 'due' | 'upcoming';

function getSourceBadge(item: ReminderApiItem): { label: string; className: string } | null {
    const titleLower = item.title.toLowerCase();
    if (titleLower.includes('rent')) {
        return {
            label: 'Rent',
            className: 'bg-blue-500/10 text-blue-600 dark:text-blue-400 border-blue-500/20',
        };
    }
    if (titleLower.includes('salar')) {
        return {
            label: 'Salaries',
            className: 'bg-purple-500/10 text-purple-600 dark:text-purple-400 border-purple-500/20',
        };
    }
    if (titleLower.includes('equipment') || titleLower.includes('maintenance')) {
        return {
            label: 'Equipment',
            className: 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20',
        };
    }
    return null;
}

const Reminders = () => {
    const { t } = useTranslation();
    const {
        data: reminders = [],
        isLoading,
        isError,
        error,
        refetch,
    } = useRemindersQuery();
    const createReminderMutation = useCreateReminderMutation();
    const {
        pendingCount,
        isSyncing,
        syncError,
        syncNow,
    } = useAutoReminderSync(true);

    const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
    const [searchQuery, setSearchQuery] = useState('');
    const [isModalOpen, setIsModalOpen] = useState(false);

    // Form state
    const [title, setTitle] = useState('');
    const [dueDate, setDueDate] = useState('');
    const [reminderNote, setReminderNote] = useState('');
    const [formError, setFormError] = useState<string | null>(null);

    const counts = useMemo(() => {
        let due = 0;
        let upcoming = 0;
        for (const item of reminders) {
            if (item.status === 'due') due += 1;
            else upcoming += 1;
        }
        return { total: reminders.length, due, upcoming };
    }, [reminders]);

    const filteredReminders = useMemo(() => {
        const q = searchQuery.trim().toLowerCase();
        return reminders
            .filter((item) => {
                if (statusFilter !== 'all' && item.status !== statusFilter) return false;
                if (!q) return true;
                return (
                    item.title.toLowerCase().includes(q)
                    || (item.reminder_note?.toLowerCase().includes(q) ?? false)
                );
            })
            .sort((a, b) => a.due_date.localeCompare(b.due_date));
    }, [reminders, statusFilter, searchQuery]);

    const handleCreateSubmit = async (e: FormEvent) => {
        e.preventDefault();
        setFormError(null);

        const trimmedTitle = title.trim();
        const trimmedDate = dueDate.trim();
        if (!trimmedTitle) {
            setFormError(t('reminders.errors.titleRequired', 'Title is required.'));
            return;
        }
        if (!isRealCalendarDate(trimmedDate)) {
            setFormError(t('reminders.errors.dueDateInvalid', 'Please enter a valid date (YYYY-MM-DD).'));
            return;
        }

        try {
            await createReminderMutation.mutateAsync({
                title: trimmedTitle,
                due_date: trimmedDate,
                ...(reminderNote.trim() ? { reminder_note: reminderNote.trim() } : {}),
            });
            setTitle('');
            setDueDate('');
            setReminderNote('');
            setIsModalOpen(false);
        } catch (err) {
            setFormError(
                err instanceof Error
                    ? err.message
                    : t('reminders.errors.createFailed', 'Failed to create reminder.'),
            );
        }
    };

    return (
        <div className="space-y-6">
            {/* Header */}
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                <div>
                    <h2 className="text-xl font-bold text-slate-800 dark:text-white">
                        {t('reminders.title', 'Administrative Reminders')}
                    </h2>
                    <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
                        {t(
                            'reminders.subtitle',
                            'Track due tasks and automatically sync rent, staff salaries, and equipment maintenance.',
                        )}
                    </p>
                </div>

                <div className="flex items-center gap-3">
                    <button
                        type="button"
                        onClick={syncNow}
                        disabled={isSyncing || pendingCount === 0}
                        className="px-3.5 py-2 rounded-xl text-sm font-medium border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0e1517] text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800/70 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                    >
                        {isSyncing
                            ? t('reminders.syncing', 'Syncing...')
                            : pendingCount > 0
                                ? t('reminders.syncPending', `Sync Auto (${pendingCount})`)
                                : t('reminders.synced', 'Auto-Synced')}
                    </button>

                    <button
                        type="button"
                        onClick={() => setIsModalOpen(true)}
                        className="px-4 py-2 rounded-xl text-sm font-semibold bg-[#85F40F] text-slate-950 hover:brightness-95 transition-all"
                    >
                        + {t('reminders.newReminder', 'New Reminder')}
                    </button>
                </div>
            </div>

            {syncError && (
                <div
                    role="alert"
                    className="p-3.5 rounded-xl bg-red-500/10 border border-red-500/20 text-sm text-red-600 dark:text-red-400 flex items-center justify-between gap-3"
                >
                    <span>{syncError}</span>
                    <button
                        type="button"
                        onClick={syncNow}
                        className="underline font-medium shrink-0"
                    >
                        {t('common.retry', 'Retry')}
                    </button>
                </div>
            )}

            {/* KPI Summary */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="p-4 rounded-2xl bg-white dark:bg-[#0e1517] border border-slate-200 dark:border-slate-800/80 shadow-smoothCard">
                    <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                        {t('reminders.stats.total', 'Total Reminders')}
                    </p>
                    <p className="text-2xl font-bold text-slate-900 dark:text-white mt-1">
                        {counts.total}
                    </p>
                </div>
                <div className="p-4 rounded-2xl bg-white dark:bg-[#0e1517] border border-red-200 dark:border-red-900/40 shadow-smoothCard">
                    <p className="text-xs font-medium text-red-600 dark:text-red-400">
                        {t('reminders.stats.due', 'Due & Overdue')}
                    </p>
                    <p className="text-2xl font-bold text-red-600 dark:text-red-400 mt-1">
                        {counts.due}
                    </p>
                </div>
                <div className="p-4 rounded-2xl bg-white dark:bg-[#0e1517] border border-slate-200 dark:border-slate-800/80 shadow-smoothCard">
                    <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                        {t('reminders.stats.upcoming', 'Upcoming')}
                    </p>
                    <p className="text-2xl font-bold text-emerald-600 dark:text-[#85F40F] mt-1">
                        {counts.upcoming}
                    </p>
                </div>
            </div>

            {/* Filters & Search */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="inline-flex rounded-xl p-1 bg-slate-100 dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800">
                    {(['all', 'due', 'upcoming'] as const).map((tab) => (
                        <button
                            key={tab}
                            type="button"
                            onClick={() => setStatusFilter(tab)}
                            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold capitalize transition-colors ${
                                statusFilter === tab
                                    ? 'bg-white dark:bg-[#0e1517] text-slate-900 dark:text-white shadow-sm'
                                    : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
                            }`}
                        >
                            {tab === 'all'
                                ? t('reminders.filters.all', 'All')
                                : tab === 'due'
                                    ? t('reminders.filters.due', 'Due / Overdue')
                                    : t('reminders.filters.upcoming', 'Upcoming')}
                        </button>
                    ))}
                </div>

                <input
                    type="search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder={t('reminders.searchPlaceholder', 'Search reminders...')}
                    aria-label={t('reminders.searchPlaceholder', 'Search reminders...')}
                    className="w-full sm:w-64 px-3.5 py-2 rounded-xl text-sm bg-white dark:bg-[#0e1517] border border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#85F40F]/50"
                />
            </div>

            {/* Content */}
            {isLoading ? (
                <div className="space-y-3" aria-busy="true" aria-label="Loading reminders">
                    {[1, 2, 3].map((n) => (
                        <div
                            key={n}
                            className="h-20 rounded-2xl bg-slate-100 dark:bg-slate-800/50 animate-pulse"
                        />
                    ))}
                </div>
            ) : isError ? (
                <div className="p-8 rounded-2xl bg-white dark:bg-[#0e1517] border border-red-200 dark:border-red-900/40 text-center space-y-3">
                    <p className="text-sm text-red-600 dark:text-red-400">
                        {error instanceof Error ? error.message : t('reminders.errors.loadFailed', 'Failed to load reminders.')}
                    </p>
                    <button
                        type="button"
                        onClick={() => void refetch()}
                        className="px-4 py-2 rounded-xl text-sm font-medium bg-slate-900 dark:bg-white text-white dark:text-slate-900"
                    >
                        {t('common.retry', 'Retry')}
                    </button>
                </div>
            ) : filteredReminders.length === 0 ? (
                <div className="p-10 rounded-2xl bg-white dark:bg-[#0e1517] border border-slate-200 dark:border-slate-800/80 text-center">
                    <p className="text-sm text-slate-500 dark:text-slate-400">
                        {t('reminders.empty', 'No reminders match your current filter.')}
                    </p>
                </div>
            ) : (
                <div className="space-y-3">
                    {filteredReminders.map((item) => {
                        const isDue = item.status === 'due';
                        const sourceBadge = getSourceBadge(item);
                        return (
                            <div
                                key={item.id}
                                className="p-4 rounded-2xl bg-white dark:bg-[#0e1517] border border-slate-200 dark:border-slate-800/80 shadow-smoothCard flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                            >
                                <div className="space-y-1">
                                    <div className="flex flex-wrap items-center gap-2">
                                        <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                                            {item.title}
                                        </h3>
                                        <span
                                            className={`px-2 py-0.5 rounded-full text-[11px] font-semibold border ${
                                                isDue
                                                    ? 'bg-red-500/10 text-red-600 dark:text-red-400 border-red-500/20'
                                                    : 'bg-emerald-500/10 text-emerald-600 dark:text-[#85F40F] border-emerald-500/20'
                                            }`}
                                        >
                                            {isDue
                                                ? t('reminders.status.due', 'Due')
                                                : t('reminders.status.upcoming', 'Upcoming')}
                                        </span>
                                        {sourceBadge && (
                                            <span
                                                className={`px-2 py-0.5 rounded-full text-[11px] font-medium border ${sourceBadge.className}`}
                                            >
                                                {sourceBadge.label}
                                            </span>
                                        )}
                                    </div>
                                    {item.reminder_note && (
                                        <p className="text-xs text-slate-500 dark:text-slate-400">
                                            {item.reminder_note}
                                        </p>
                                    )}
                                </div>

                                <div className="text-xs font-mono text-slate-500 dark:text-slate-400 shrink-0">
                                    {item.due_date}
                                </div>
                            </div>
                        );
                    })}
                </div>
            )}

            {/* Create Reminder Modal */}
            {isModalOpen && (
                <div
                    role="dialog"
                    aria-modal="true"
                    aria-labelledby="create-reminder-title"
                    className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
                >
                    <div className="w-full max-w-md rounded-2xl bg-white dark:bg-[#0e1517] border border-slate-200 dark:border-slate-800 p-6 shadow-xl space-y-4">
                        <div className="flex items-center justify-between">
                            <h3
                                id="create-reminder-title"
                                className="text-lg font-bold text-slate-900 dark:text-white"
                            >
                                {t('reminders.newReminder', 'New Reminder')}
                            </h3>
                            <button
                                type="button"
                                onClick={() => setIsModalOpen(false)}
                                aria-label={t('common.close', 'Close')}
                                className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 text-sm"
                            >
                                ✕
                            </button>
                        </div>

                        <form onSubmit={handleCreateSubmit} className="space-y-4">
                            <div>
                                <label
                                    htmlFor="reminder-title"
                                    className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1"
                                >
                                    {t('reminders.form.title', 'Title')} *
                                </label>
                                <input
                                    id="reminder-title"
                                    type="text"
                                    required
                                    value={title}
                                    onChange={(e) => setTitle(e.target.value)}
                                    placeholder="e.g. Pay electricity bill"
                                    className="w-full px-3.5 py-2 rounded-xl text-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#85F40F]/50"
                                />
                            </div>

                            <div>
                                <label
                                    htmlFor="reminder-due-date"
                                    className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1"
                                >
                                    {t('reminders.form.dueDate', 'Due Date')} *
                                </label>
                                <input
                                    id="reminder-due-date"
                                    type="date"
                                    required
                                    value={dueDate}
                                    onChange={(e) => setDueDate(e.target.value)}
                                    className="w-full px-3.5 py-2 rounded-xl text-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#85F40F]/50"
                                />
                            </div>

                            <div>
                                <label
                                    htmlFor="reminder-note"
                                    className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1"
                                >
                                    {t('reminders.form.note', 'Note (Optional)')}
                                </label>
                                <textarea
                                    id="reminder-note"
                                    rows={3}
                                    value={reminderNote}
                                    onChange={(e) => setReminderNote(e.target.value)}
                                    placeholder="Optional details..."
                                    className="w-full px-3.5 py-2 rounded-xl text-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#85F40F]/50"
                                />
                            </div>

                            {formError && (
                                <p role="alert" className="text-xs text-red-600 dark:text-red-400">
                                    {formError}
                                </p>
                            )}

                            <div className="flex justify-end gap-2 pt-2">
                                <button
                                    type="button"
                                    onClick={() => setIsModalOpen(false)}
                                    className="px-4 py-2 rounded-xl text-sm font-medium border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300"
                                >
                                    {t('common.cancel', 'Cancel')}
                                </button>
                                <button
                                    type="submit"
                                    disabled={createReminderMutation.isPending}
                                    className="px-4 py-2 rounded-xl text-sm font-semibold bg-[#85F40F] text-slate-950 hover:brightness-95 disabled:opacity-50"
                                >
                                    {createReminderMutation.isPending
                                        ? t('common.saving', 'Saving...')
                                        : t('reminders.form.submit', 'Create Reminder')}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
};

export default Reminders;
