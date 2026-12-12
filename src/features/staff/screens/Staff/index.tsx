'use client';

import { useRef, useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import {
    Badge,
    Button,
    Modal,
    PasswordInput,
    Select,
    Skeleton,
    Table,
    TextInput,
} from '@mantine/core';
import { HiOutlinePencilSquare, HiOutlinePlus, HiOutlineTrash } from 'react-icons/hi2';
import {
    useCreateStaffMutation,
    useDeleteStaffMutation,
    useStaffQuery,
    useUpdateStaffMutation,
    type CreateStaffRequest,
    type UpdateStaffRequest,
} from '@/features/staff/api/staffQueries';
import { getApiErrorMessage } from '@/shared/utils/apiErrors';
import { formatDate } from '@/shared/utils/formatters';
import { useToast } from '@/shared/providers/ToastContext';
import ConfirmModal from '@/shared/components/ui/ConfirmModal';
import type { StaffMember, StaffRole } from '@/features/staff/types/staff.types';

const inputClasses = {
    input: 'bg-slate-50! dark:bg-white/5! border-slate-200! dark:border-white/10! text-slate-900! dark:text-white! rounded-xl!',
    label: 'text-xs! font-bold! text-slate-700! dark:text-slate-200! mb-1.5!',
    dropdown: 'bg-white! dark:bg-[#0e1517]! border border-slate-200! dark:border-white/10! rounded-xl! shadow-xl',
    option: 'text-xs! font-medium! hover:bg-slate-100! dark:hover:bg-white/10! rounded-lg!',
};

const roleColors: Record<StaffRole, string> = {
    receptionist: 'blue',
    coach: 'grape',
    trainer: 'grape',
    owner: 'gray',
};

const initialFormValues: CreateStaffRequest = {
    name: '',
    phone: '',
    password: '',
    role: 'receptionist',
};

type StaffFormValues = Omit<CreateStaffRequest, 'role'> & { role: StaffRole };

const Staff = () => {
    const { t, i18n } = useTranslation();
    const { toast } = useToast();
    const { data, isLoading, isError, isFetching, refetch } = useStaffQuery();
    const { mutateAsync: createStaff, isPending: isCreating } = useCreateStaffMutation();
    const { mutateAsync: updateStaff, isPending: isUpdating } = useUpdateStaffMutation();
    const { mutateAsync: deleteStaff, isPending: isDeleting } = useDeleteStaffMutation();
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [editingStaff, setEditingStaff] = useState<StaffMember | null>(null);
    const [staffToDelete, setStaffToDelete] = useState<StaffMember | null>(null);
    const [formValues, setFormValues] = useState<StaffFormValues>(initialFormValues);
    const submitLocked = useRef(false);
    const deleteLocked = useRef(false);
    const requestInFlight = useRef(false);
    const isSaving = isCreating || isUpdating;
    const isMutating = isSaving || isDeleting;

    const openModal = () => {
        if (requestInFlight.current) return;
        setEditingStaff(null);
        submitLocked.current = false;
        setFormValues(initialFormValues);
        setIsModalOpen(true);
    };

    const openEditModal = (member: StaffMember) => {
        if (requestInFlight.current) return;
        setEditingStaff(member);
        submitLocked.current = false;
        setFormValues({
            name: member.name,
            phone: member.phone,
            password: '',
            role: member.role,
        });
        setIsModalOpen(true);
    };

    const closeModal = () => {
        if (requestInFlight.current) return;
        setIsModalOpen(false);
        setEditingStaff(null);
        setFormValues(initialFormValues);
    };

    const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        if (submitLocked.current || isSaving) return;

        submitLocked.current = true;
        requestInFlight.current = true;
        try {
            let response: Awaited<ReturnType<typeof createStaff>>;
            if (editingStaff) {
                response = await updateStaff({
                    id: editingStaff.id,
                    name: formValues.name.trim(),
                    phone: formValues.phone.trim(),
                    role: formValues.role,
                    ...(formValues.password ? { password: formValues.password } : {}),
                } satisfies { id: number } & UpdateStaffRequest);
            } else {
                if (formValues.role !== 'receptionist' && formValues.role !== 'coach') {
                    toast.error(t('common.errorOccurred'));
                    return;
                }

                response = await createStaff({
                    ...formValues,
                    name: formValues.name.trim(),
                    phone: formValues.phone.trim(),
                    role: formValues.role,
                });
            }

            if (!response.success) {
                toast.error(response.message || t('common.errorOccurred'));
                return;
            }

            toast.success(t(editingStaff ? 'staff.updateSuccess' : 'staff.createSuccess'));
            setIsModalOpen(false);
            setEditingStaff(null);
            setFormValues(initialFormValues);
        } catch (error) {
            toast.error(getApiErrorMessage(error, t));
        } finally {
            submitLocked.current = false;
            requestInFlight.current = false;
        }
    };

    const handleConfirmDelete = async () => {
        if (!staffToDelete || deleteLocked.current || isDeleting) return;
        deleteLocked.current = true;
        requestInFlight.current = true;
        try {
            const response = await deleteStaff(staffToDelete.id);
            if (!response.success) {
                toast.error(response.message || t('common.errorOccurred'));
                return;
            }

            toast.success(t('staff.deleteSuccess'));
            setStaffToDelete(null);
        } catch (error) {
            toast.error(getApiErrorMessage(error, t));
        } finally {
            deleteLocked.current = false;
            requestInFlight.current = false;
        }
    };

    if (isLoading) {
        return (
            <section className="space-y-4">
                <h2 className="text-xl font-bold text-slate-800 dark:text-white">
                    {t('staff.title')}
                </h2>
                <div className="rounded-2xl bg-white dark:bg-[#0e1517] border border-slate-200 dark:border-slate-800/80 p-5">
                    {Array.from({ length: 5 }, (_, index) => (
                        <Skeleton key={index} height={42} mt="sm" radius="md" />
                    ))}
                </div>
            </section>
        );
    }

    return (
        <section className="w-full min-w-0 space-y-4">
            <div className="flex flex-col items-stretch gap-3 sm:flex-row sm:items-center sm:justify-between">
                <h2 className="text-xl font-bold text-slate-800 dark:text-white">
                    {t('staff.title')}
                </h2>
                <Button
                    onClick={openModal}
                    leftSection={<HiOutlinePlus size={18} />}
                    radius="md"
                    className="w-full bg-linear-to-r from-[#85F40F] to-[#6CC80A] hover:from-[#95E913] hover:to-[#79BE0D] text-brand-950 font-bold transition-all shadow-[0_0_15px_rgba(133,244,15,0.35)] sm:w-auto"
                >
                    {t('staff.addStaff')}
                </Button>
            </div>

            {isError ? (
                <div className="rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/60 p-5 text-center sm:p-8">
                    <p className="text-sm text-rose-600 dark:text-rose-400 font-semibold">
                        {t('staff.loadError')}
                    </p>
                    <Button
                        variant="subtle"
                        color="red"
                        onClick={() => refetch()}
                        loading={isFetching}
                        mt="sm"
                    >
                        {t('staff.retry')}
                    </Button>
                </div>
            ) : data?.data.staff.length ? (
                <>
                    <ul className="grid min-w-0 grid-cols-1 gap-3 md:grid-cols-2 xl:hidden">
                        {data.data.staff.map((member) => (
                            <li
                                key={member.id}
                                className="min-w-0 rounded-2xl border border-slate-200 bg-white p-4 shadow-smoothCard dark:border-slate-800/80 dark:bg-[#0e1517]"
                            >
                                <h3 className="break-words text-base font-bold text-slate-900 dark:text-white">
                                    {member.name}
                                </h3>
                                <dl className="mt-4 grid min-w-0 grid-cols-1 gap-x-4 gap-y-3 sm:grid-cols-2">
                                    <div className="min-w-0">
                                        <dt className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                                            {t('staff.columns.phone')}
                                        </dt>
                                        <dd dir="ltr" className="mt-1 break-all text-sm font-mono text-slate-800 dark:text-slate-200">
                                            {member.phone}
                                        </dd>
                                    </div>
                                    <div className="min-w-0">
                                        <dt className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                                            {t('staff.columns.email')}
                                        </dt>
                                        <dd className="mt-1 break-all text-sm text-slate-800 dark:text-slate-200">
                                            {member.email || '—'}
                                        </dd>
                                    </div>
                                    <div className="min-w-0">
                                        <dt className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                                            {t('staff.columns.role')}
                                        </dt>
                                        <dd className="mt-1">
                                            <Badge
                                                color={roleColors[member.role] ?? 'gray'}
                                                variant="light"
                                                radius="md"
                                                size="sm"
                                                className="max-w-full whitespace-normal"
                                            >
                                                {t(`staff.${member.role}`, member.role)}
                                            </Badge>
                                        </dd>
                                    </div>
                                    <div className="min-w-0">
                                        <dt className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                                            {t('staff.columns.createdAt')}
                                        </dt>
                                        <dd className="mt-1 text-sm text-slate-800 dark:text-slate-200">
                                            {formatDate(member.created_at, i18n.dir() === 'rtl' ? 'ar-EG' : 'en-US')}
                                        </dd>
                                    </div>
                                </dl>
                                <div className="mt-4 grid grid-cols-2 gap-2 border-t border-slate-100 pt-3 dark:border-slate-800">
                                    <Button
                                        variant="light"
                                        color="blue"
                                        leftSection={<HiOutlinePencilSquare size={16} />}
                                        aria-label={`${t('common.edit')} ${member.name}`}
                                        disabled={isMutating}
                                        onClick={() => openEditModal(member)}
                                    >
                                        {t('common.edit')}
                                    </Button>
                                    <Button
                                        variant="light"
                                        color="red"
                                        leftSection={<HiOutlineTrash size={16} />}
                                        aria-label={`${t('common.delete')} ${member.name}`}
                                        disabled={isMutating}
                                        onClick={() => setStaffToDelete(member)}
                                    >
                                        {t('common.delete')}
                                    </Button>
                                </div>
                            </li>
                        ))}
                    </ul>
                    <div className="hidden min-w-0 rounded-2xl border border-slate-200 bg-white shadow-smoothCard dark:border-slate-800/80 dark:bg-[#0e1517] xl:block">
                        <div className="overflow-x-auto">
                            <Table highlightOnHover verticalSpacing="md" horizontalSpacing="md" className="min-w-[800px]">
                                <Table.Thead className="bg-slate-50 dark:bg-[#0c101d]">
                                    <Table.Tr>
                                        <Table.Th>{t('staff.columns.name')}</Table.Th>
                                        <Table.Th>{t('staff.columns.phone')}</Table.Th>
                                        <Table.Th>{t('staff.columns.email')}</Table.Th>
                                        <Table.Th>{t('staff.columns.role')}</Table.Th>
                                        <Table.Th>{t('staff.columns.createdAt')}</Table.Th>
                                        <Table.Th>{t('common.actions')}</Table.Th>
                                    </Table.Tr>
                                </Table.Thead>
                                <Table.Tbody>
                                    {data.data.staff.map((member) => (
                                        <Table.Tr key={member.id}>
                                            <Table.Td>
                                                <span className="font-semibold text-sm text-slate-800 dark:text-white">
                                                    {member.name}
                                                </span>
                                            </Table.Td>
                                            <Table.Td>
                                                <code dir="ltr" className="font-mono text-xs text-[#85F40F] bg-[#85F40F]/10 px-2 py-0.5 rounded-md">
                                                    {member.phone}
                                                </code>
                                            </Table.Td>
                                            <Table.Td className="text-sm text-slate-600 dark:text-slate-400">
                                                {member.email || '—'}
                                            </Table.Td>
                                            <Table.Td>
                                                <Badge color={roleColors[member.role] ?? 'gray'} variant="light" radius="md" size="sm">
                                                    {t(`staff.${member.role}`, member.role)}
                                                </Badge>
                                            </Table.Td>
                                            <Table.Td className="text-xs text-slate-600 dark:text-slate-400">
                                                {formatDate(member.created_at, i18n.dir() === 'rtl' ? 'ar-EG' : 'en-US')}
                                            </Table.Td>
                                            <Table.Td>
                                                <div className="flex items-center gap-1">
                                                    <Button
                                                        variant="subtle"
                                                        color="blue"
                                                        size="compact-sm"
                                                        aria-label={`${t('common.edit')} ${member.name}`}
                                                        title={t('common.edit')}
                                                        disabled={isMutating}
                                                        onClick={() => openEditModal(member)}
                                                    >
                                                        <HiOutlinePencilSquare size={16} />
                                                    </Button>
                                                    <Button
                                                        variant="subtle"
                                                        color="red"
                                                        size="compact-sm"
                                                        aria-label={`${t('common.delete')} ${member.name}`}
                                                        title={t('common.delete')}
                                                        disabled={isMutating}
                                                        onClick={() => setStaffToDelete(member)}
                                                    >
                                                        <HiOutlineTrash size={16} />
                                                    </Button>
                                                </div>
                                            </Table.Td>
                                        </Table.Tr>
                                    ))}
                                </Table.Tbody>
                            </Table>
                        </div>
                    </div>
                </>
            ) : (
                <div className="rounded-2xl bg-white dark:bg-[#0e1517] border border-slate-200 dark:border-slate-800/80 shadow-smoothCard p-8 text-center sm:p-12">
                    <p className="text-sm text-slate-500 dark:text-slate-400">
                        {t('staff.empty')}
                    </p>
                </div>
            )}

            <Modal
                opened={isModalOpen}
                onClose={closeModal}
                title={t(editingStaff ? 'staff.editStaffTitle' : 'staff.addStaffTitle')}
                centered
                radius="lg"
                overlayProps={{ backgroundOpacity: 0.55, blur: 4 }}
                classNames={{
                    header: 'dark:!bg-[#0e1517] border-b dark:!border-slate-800 !px-5 !py-4',
                    content: 'dark:!bg-[#0e1517] border border-slate-200 dark:border-slate-800 shadow-2xl rounded-2xl',
                    body: 'p-5',
                }}
            >
                <form onSubmit={handleSubmit} className="space-y-4">
                    <TextInput
                        label={t('staff.fields.name')}
                        value={formValues.name}
                        onChange={(event) => {
                            const name = event.currentTarget.value;
                            setFormValues((current) => ({ ...current, name }));
                        }}
                        classNames={inputClasses}
                    />
                    <TextInput
                        label={t('staff.fields.phone')}
                        type="tel"
                        dir="ltr"
                        value={formValues.phone}
                        onChange={(event) => {
                            const phone = event.currentTarget.value;
                            setFormValues((current) => ({ ...current, phone }));
                        }}
                        classNames={inputClasses}
                    />
                    <PasswordInput
                        label={t('staff.fields.password')}
                        placeholder={editingStaff ? t('staff.fields.passwordOptional') : undefined}
                        value={formValues.password}
                        onChange={(event) => {
                            const password = event.currentTarget.value;
                            setFormValues((current) => ({ ...current, password }));
                        }}
                        classNames={inputClasses}
                    />
                    <Select
                        label={t('staff.role')}
                        data={[
                            { value: 'receptionist', label: t('staff.receptionist') },
                            { value: 'coach', label: t('staff.coach') },
                            ...(editingStaff ? [{ value: 'trainer', label: t('staff.trainer') }] : []),
                            ...(editingStaff?.role === 'owner'
                                ? [{ value: 'owner', label: t('staff.owner') }]
                                : []),
                        ]}
                        value={formValues.role}
                        onChange={(value) => {
                            if (
                                value === 'receptionist'
                                || value === 'coach'
                                || value === 'trainer'
                                || value === 'owner'
                            ) {
                                setFormValues((current) => ({ ...current, role: value }));
                            }
                        }}
                        allowDeselect={false}
                        classNames={inputClasses}
                    />
                    <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end sm:gap-3">
                        <Button type="button" variant="default" onClick={closeModal} disabled={isSaving} className="w-full sm:w-auto">
                            {t('common.cancel')}
                        </Button>
                        <Button type="submit" loading={isSaving} disabled={isSaving} className="w-full bg-[#85F40F] text-brand-950 hover:bg-[#95E913] sm:w-auto">
                            {t(editingStaff ? 'common.save' : 'staff.addStaff')}
                        </Button>
                    </div>
                </form>
            </Modal>
            <ConfirmModal
                opened={Boolean(staffToDelete)}
                close={() => {
                    if (!requestInFlight.current) setStaffToDelete(null);
                }}
                title={t('staff.deleteTitle')}
                description={t('staff.deleteDesc', { name: staffToDelete?.name ?? '' })}
                actionText={t('common.delete')}
                cancelText={t('common.cancel')}
                color="red"
                isLoading={isDeleting}
                handleConfirm={handleConfirmDelete}
            />
        </section>
    );
};

export default Staff;
