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
import { HiOutlinePlus } from 'react-icons/hi2';
import {
    useCreateStaffMutation,
    useStaffQuery,
    type CreateStaffRequest,
    type StaffRole,
} from '@/features/staff/api/staffQueries';
import { getApiErrorMessage } from '@/shared/utils/apiErrors';
import { formatDate } from '@/shared/utils/formatters';
import { useToast } from '@/shared/providers/ToastContext';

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

const Staff = () => {
    const { t, i18n } = useTranslation();
    const { toast } = useToast();
    const { data, isLoading, isError, isFetching, refetch } = useStaffQuery();
    const { mutateAsync: createStaff, isPending: isCreating } = useCreateStaffMutation();
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [formValues, setFormValues] = useState<CreateStaffRequest>(initialFormValues);
    const submitLocked = useRef(false);
    const requestInFlight = useRef(false);

    const openModal = () => {
        if (requestInFlight.current) return;
        submitLocked.current = false;
        setIsModalOpen(true);
    };

    const closeModal = () => {
        setIsModalOpen(false);
        setFormValues(initialFormValues);
    };

    const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        if (submitLocked.current) return;

        submitLocked.current = true;
        requestInFlight.current = true;
        try {
            const response = await createStaff(formValues);
            if (!response.success) {
                submitLocked.current = false;
                toast.error(response.message || t('common.errorOccurred'));
                return;
            }

            toast.success(t('staff.createSuccess'));
            closeModal();
        } catch (error) {
            submitLocked.current = false;
            toast.error(getApiErrorMessage(error, t));
        } finally {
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
        <section className="space-y-4">
            <div className="flex items-center justify-between gap-3">
                <h2 className="text-xl font-bold text-slate-800 dark:text-white">
                    {t('staff.title')}
                </h2>
                <Button
                    onClick={openModal}
                    leftSection={<HiOutlinePlus size={18} />}
                    radius="md"
                    className="bg-linear-to-r from-[#85F40F] to-[#6CC80A] hover:from-[#95E913] hover:to-[#79BE0D] text-brand-950 font-bold transition-all shadow-[0_0_15px_rgba(133,244,15,0.35)]"
                >
                    {t('staff.addStaff')}
                </Button>
            </div>

            {isError ? (
                <div className="rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/60 p-8 text-center">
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
                <div className="rounded-2xl bg-white dark:bg-[#0e1517] border border-slate-200 dark:border-slate-800/80 shadow-smoothCard overflow-hidden">
                    <div className="overflow-x-auto">
                        <Table highlightOnHover verticalSpacing="md" horizontalSpacing="md" className="min-w-full">
                            <Table.Thead className="bg-slate-50 dark:bg-[#0c101d]">
                                <Table.Tr>
                                    <Table.Th>{t('staff.columns.name')}</Table.Th>
                                    <Table.Th>{t('staff.columns.phone')}</Table.Th>
                                    <Table.Th>{t('staff.columns.email')}</Table.Th>
                                    <Table.Th>{t('staff.columns.role')}</Table.Th>
                                    <Table.Th>{t('staff.columns.createdAt')}</Table.Th>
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
                                    </Table.Tr>
                                ))}
                            </Table.Tbody>
                        </Table>
                    </div>
                </div>
            ) : (
                <div className="rounded-2xl bg-white dark:bg-[#0e1517] border border-slate-200 dark:border-slate-800/80 shadow-smoothCard p-12 text-center">
                    <p className="text-sm text-slate-500 dark:text-slate-400">
                        {t('staff.empty')}
                    </p>
                </div>
            )}

            <Modal
                opened={isModalOpen}
                onClose={closeModal}
                title={t('staff.addStaffTitle')}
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
                        ]}
                        value={formValues.role}
                        onChange={(value) => {
                            if (value === 'receptionist' || value === 'coach') {
                                setFormValues((current) => ({ ...current, role: value }));
                            }
                        }}
                        allowDeselect={false}
                        classNames={inputClasses}
                    />
                    <div className="flex justify-end gap-3 pt-2">
                        <Button type="button" variant="default" onClick={closeModal} disabled={isCreating}>
                            {t('common.cancel')}
                        </Button>
                        <Button type="submit" loading={isCreating} disabled={isCreating} className="bg-[#85F40F] text-brand-950 hover:bg-[#95E913]">
                            {t('staff.addStaff')}
                        </Button>
                    </div>
                </form>
            </Modal>
        </section>
    );
};

export default Staff;
