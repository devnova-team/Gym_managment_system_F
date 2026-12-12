import { MantineProvider } from '@mantine/core';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import Staff from '@/features/staff/screens/Staff';

const { updateStaff, deleteStaff, toastSuccess, toastError } = vi.hoisted(() => ({
    updateStaff: vi.fn(),
    deleteStaff: vi.fn(),
    toastSuccess: vi.fn(),
    toastError: vi.fn(),
}));

vi.mock('react-i18next', () => ({
    useTranslation: () => ({
        t: (key: string) => key,
        i18n: { dir: () => 'ltr' },
    }),
}));

vi.mock('@/shared/providers/ToastContext', () => ({
    useToast: () => ({ toast: { success: toastSuccess, error: toastError } }),
}));

vi.mock('@/features/staff/api/staffQueries', () => ({
    useStaffQuery: () => ({
        data: {
            success: true,
            message: 'OK',
            data: {
                staff: [{
                    id: 12,
                    name: 'Ada Coach',
                    phone: '01000000000',
                    email: null,
                    role: 'coach',
                    created_at: '2026-01-01',
                }],
            },
        },
        isLoading: false,
        isError: false,
        isFetching: false,
        refetch: vi.fn(),
    }),
    useCreateStaffMutation: () => ({ mutateAsync: vi.fn(), isPending: false }),
    useUpdateStaffMutation: () => ({ mutateAsync: updateStaff, isPending: false }),
    useDeleteStaffMutation: () => ({ mutateAsync: deleteStaff, isPending: false }),
}));

const renderStaff = () => render(
    <MantineProvider>
        <Staff />
    </MantineProvider>,
);

describe('Staff mutation click protection', () => {
    beforeEach(() => {
        updateStaff.mockReset();
        deleteStaff.mockReset();
        toastSuccess.mockReset();
        toastError.mockReset();
        vi.stubGlobal('matchMedia', vi.fn(() => ({
            matches: false,
            addListener: vi.fn(),
            removeListener: vi.fn(),
            addEventListener: vi.fn(),
            removeEventListener: vi.fn(),
            media: '',
            onchange: null,
            dispatchEvent: vi.fn(),
        })));
        vi.stubGlobal('ResizeObserver', class {
            observe() {}
            unobserve() {}
            disconnect() {}
        });
    });

    it('sends only one update when the form is submitted repeatedly before it settles', async () => {
        let resolveUpdate!: (response: { success: boolean; message: string }) => void;
        const updatePromise = new Promise<{ success: boolean; message: string }>((resolve) => {
            resolveUpdate = resolve;
        });
        updateStaff.mockReturnValue(updatePromise);
        renderStaff();

        fireEvent.click(screen.getAllByRole('button', { name: 'common.edit Ada Coach' })[0]);
        await screen.findByLabelText('staff.fields.name');
        const form = document.querySelector('form');
        expect(form).not.toBeNull();
        fireEvent.submit(form!);
        fireEvent.submit(form!);

        expect(updateStaff).toHaveBeenCalledOnce();
        await act(async () => {
            resolveUpdate({ success: true, message: 'Updated' });
            await updatePromise;
        });
    });

    it('sends only one delete when confirmation is clicked repeatedly before it settles', async () => {
        let resolveDelete!: (response: { success: boolean; message: string }) => void;
        const deletePromise = new Promise<{ success: boolean; message: string }>((resolve) => {
            resolveDelete = resolve;
        });
        deleteStaff.mockReturnValue(deletePromise);
        renderStaff();

        fireEvent.click(screen.getAllByRole('button', { name: 'common.delete Ada Coach' })[0]);
        const confirmButton = await screen.findByRole('button', { name: /^common\.delete$/ });
        fireEvent.click(confirmButton);
        fireEvent.click(confirmButton);

        expect(deleteStaff).toHaveBeenCalledOnce();
        await act(async () => {
            resolveDelete({ success: true, message: 'Deleted' });
            await deletePromise;
        });
    });
});
