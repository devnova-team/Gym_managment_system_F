import * as yup from 'yup';
import { isRealCalendarDate } from '@/shared/utils/date';
import type { CreateReminderRequest } from '@/features/reminders/types';

export const createReminderSchema = yup.object({
    title: yup
        .string()
        .trim()
        .required('reminders.errors.titleRequired')
        .typeError('reminders.errors.titleRequired'),
    due_date: yup
        .string()
        .required('reminders.errors.dueDateRequired')
        .typeError('reminders.errors.dueDateRequired')
        .test(
            'valid-calendar-date',
            'reminders.errors.dueDateInvalid',
            (value) => value === undefined || isRealCalendarDate(value),
        ),
    reminder_note: yup
        .string()
        .optional()
        .typeError('reminders.errors.noteInvalid'),
});

export const validateReminderForm = (values: unknown): CreateReminderRequest =>
    createReminderSchema.validateSync(values, {
        abortEarly: false,
        stripUnknown: true,
    });
