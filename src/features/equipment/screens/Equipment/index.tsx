
'use client';

import { useMemo, useRef, useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import {
    Badge,
    Button,
    Modal,
    Select,
    Skeleton,
    Table,
    TextInput,
} from '@mantine/core';
import {
    HiOutlineMagnifyingGlass,
    HiOutlinePencilSquare,
    HiOutlinePlus,
    HiOutlineTrash,
} from 'react-icons/hi2';
import {
    useCreateEquipmentMutation,
    useDeleteEquipmentMutation,
    useEquipmentQuery,
    useUpdateEquipmentMutation,
} from '@/features/equipment/api/equipmentQueries';
import type {
    Equipment,
    EquipmentMaintenanceStatus,
} from '@/features/equipment/types';
import { getApiErrorMessage } from '@/shared/utils/apiErrors';
import { useToast } from '@/shared/providers/ToastContext';
import { formatDate } from '@/shared/utils/formatters';

const inputClasses = {
    input: 'bg-slate-50! dark:bg-white/5! border-slate-200! dark:border-white/10! text-slate-900! dark:text-white! rounded-xl!',
    label: 'text-xs! font-bold! text-slate-700! dark:text-slate-200! mb-1.5!',
    dropdown: 'bg-white! dark:bg-[#0e1517]! border border-slate-200! dark:border-white/10! rounded-xl! shadow-xl',
};

type FormValues = {
    name: string;
    purchase_date: string;
    last_maintenance_date: string;
    next_maintenance_due: string;
};

const emptyForm: FormValues = {
    name: '',
    purchase_date: '',
    last_maintenance_date: '',
    next_maintenance_due: '',
};

const statusColor: Record<
    Exclude<EquipmentMaintenanceStatus, null>,
    'rose' | 'amber' | 'teal'
> = {
    overdue: 'rose',
    due_soon: 'amber',
    ok: 'teal',
};

const Equipment = () => {
    const { t, i18n } = useTranslation();
    const { toast } = useToast();

    const {
        data,
        isLoading,
        isError,
        isFetching,
        refetch,
    } = useEquipmentQuery();

    const createMutation = useCreateEquipmentMutation();
    const updateMutation = useUpdateEquipmentMutation();
    const deleteMutation = useDeleteEquipmentMutation();

    const [isModalOpen, setIsModalOpen] = useState(false);
    const [editingEquipment, setEditingEquipment] =
        useState<Equipment | null>(null);
    const [equipmentToDelete, setEquipmentToDelete] =
        useState<Equipment | null>(null);

    const [formValues, setFormValues] = useState<FormValues>(emptyForm);
    const [formError, setFormError] = useState('');
    const [search, setSearch] = useState('');
    const [statusFilter, setStatusFilter] = useState('all');

    const submitLocked = useRef(false);
    const deleteLocked = useRef(false);
    const requestInFlight = useRef(false);

    const isSaving = createMutation.isPending || updateMutation.isPending;

    // Open create modal
    const openCreate = () => {
        if (requestInFlight.current) return;

        submitLocked.current = false;
        setEditingEquipment(null);
        setFormValues(emptyForm);
        setFormError('');
        setIsModalOpen(true);
    };

    // Open edit modal
    const openEdit = (equipment: Equipment) => {
        if (requestInFlight.current) return;

        submitLocked.current = false;
        setEditingEquipment(equipment);

        setFormValues({
            name: equipment.name,
            purchase_date: equipment.purchase_date ?? '',
            last_maintenance_date:
                equipment.last_maintenance_date ?? '',
            next_maintenance_due:
                equipment.next_maintenance_due ?? '',
        });

        setFormError('');
        setIsModalOpen(true);
    };

    // Close form modal
    const closeModal = () => {
        if (requestInFlight.current) return;

        setIsModalOpen(false);
        setEditingEquipment(null);
        setFormValues(emptyForm);
        setFormError('');
    };

    // Submit create / update
    const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();

        if (submitLocked.current || isSaving) return;

        const name = formValues.name.trim();

        if (!name) {
            setFormError(t('equipment.errors.nameRequired'));
            return;
        }

        if (
            formValues.last_maintenance_date &&
            formValues.next_maintenance_due &&
            formValues.next_maintenance_due <
                formValues.last_maintenance_date
        ) {
            setFormError(t('equipment.errors.nextAfterLast'));
            return;
        }

        const values = {
            name,
            purchase_date: formValues.purchase_date || null,
            last_maintenance_date:
                formValues.last_maintenance_date || null,
            next_maintenance_due:
                formValues.next_maintenance_due || null,
        };

        submitLocked.current = true;
        requestInFlight.current = true;

        try {
            if (editingEquipment) {
                const patch: Record<string, string | null> = {};

                if (name !== editingEquipment.name) {
                    patch.name = name;
                }

                if (
                    (formValues.purchase_date || null) !==
                    editingEquipment.purchase_date
                ) {
                    patch.purchase_date =
                        formValues.purchase_date || null;
                }

                if (
                    (formValues.last_maintenance_date || null) !==
                    editingEquipment.last_maintenance_date
                ) {
                    patch.last_maintenance_date =
                        formValues.last_maintenance_date || null;
                }

                if (
                    (formValues.next_maintenance_due || null) !==
                    editingEquipment.next_maintenance_due
                ) {
                    patch.next_maintenance_due =
                        formValues.next_maintenance_due || null;
                }

                if (Object.keys(patch).length === 0) {
                    setFormError(t('equipment.errors.noChanges'));
                    return;
                }

                const response = await updateMutation.updateEquipment({
                    id: editingEquipment.id,
                    ...patch,
                });

                if (!response.success) {
                    toast.error(
                        response.message || t('common.errorOccurred')
                    );
                    return;
                }

                toast.success(t('equipment.updateSuccess'));
            } else {
                const response =
                    await createMutation.createEquipment(values);

                if (!response.success) {
                    toast.error(
                        response.message || t('common.errorOccurred')
                    );
                    return;
                }

                toast.success(t('equipment.createSuccess'));
            }

            setIsModalOpen(false);
            setEditingEquipment(null);
            setFormValues(emptyForm);
            setFormError('');
        } catch (error) {
            toast.error(getApiErrorMessage(error, t));
        } finally {
            submitLocked.current = false;
            requestInFlight.current = false;
        }
    };

    // Confirm delete
    const handleConfirmDelete = async () => {
        if (
            !equipmentToDelete ||
            deleteLocked.current ||
            deleteMutation.isPending
        ) {
            return;
        }

        deleteLocked.current = true;
        requestInFlight.current = true;

        try {
            const response = await deleteMutation.deleteEquipment(
                equipmentToDelete.id
            );

            if (!response.success) {
                toast.error(
                    response.message || t('common.errorOccurred')
                );
                return;
            }

            toast.success(t('equipment.deleteSuccess'));
            setEquipmentToDelete(null);
        } catch (error) {
            toast.error(getApiErrorMessage(error, t));
        } finally {
            deleteLocked.current = false;
            requestInFlight.current = false;
        }
    };

    // Equipment data
    const equipment = data?.data.equipment ?? [];

    const visibleEquipment = useMemo(() => {
        const normalizedSearch = search.trim().toLowerCase();

        return equipment
            .filter((item) => {
                if (!normalizedSearch) return true;

                return item.name
                    .toLowerCase()
                    .includes(normalizedSearch);
            })
            .filter((item) => {
                if (statusFilter === 'all') return true;

                if (statusFilter === 'no_date') {
                    return item.next_maintenance_due === null;
                }

                return item.maintenance_status === statusFilter;
            })
            .sort((left, right) => {
                if (
                    !left.next_maintenance_due &&
                    !right.next_maintenance_due
                ) {
                    return left.name.localeCompare(right.name);
                }

                if (!left.next_maintenance_due) return 1;
                if (!right.next_maintenance_due) return -1;

                return left.next_maintenance_due.localeCompare(
                    right.next_maintenance_due
                );
            });
    }, [equipment, search, statusFilter]);

    const statusLabel = (item: Equipment) => {
        if (!item.maintenance_status) {
            return t('equipment.status.none');
        }

        return t(`equipment.status.${item.maintenance_status}`);
    };

    // Loading state
    if (isLoading) {
        return (
            <section className="space-y-4">
                <h2 className="text-xl font-bold text-slate-800 dark:text-white">
                    {t('equipment.title')}
                </h2>

                <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800/80 dark:bg-[#0e1517]">
                    {Array.from({ length: 5 }, (_, index) => (
                        <Skeleton
                            key={index}
                            height={42}
                            mt="sm"
                            radius="md"
                        />
                    ))}
                </div>
            </section>
        );
    }

    return (
        <section className="w-full min-w-0 space-y-4">
            {/* Header */}
            <div className="flex flex-col items-stretch gap-3 sm:flex-row sm:items-center sm:justify-between">
                <h2 className="text-xl font-bold text-slate-800 dark:text-white">
                    {t('equipment.title')}
                </h2>

                <Button
                    onClick={openCreate}
                    leftSection={<HiOutlinePlus size={18} />}
                    radius="md"
                    className="w-full bg-linear-to-r from-[#85F40F] to-[#6CC80A] text-brand-950 font-bold sm:w-auto"
                >
                    {t('equipment.addEquipment')}
                </Button>
            </div>

            {/* Error state */}
            {isError ? (
                <div className="rounded-2xl border border-rose-200 bg-rose-50 p-5 text-center dark:border-rose-900/60 dark:bg-rose-950/40 sm:p-8">
                    <p className="text-sm font-semibold text-rose-600 dark:text-rose-400">
                        {t('equipment.loadError')}
                    </p>

                    <Button
                        variant="subtle"
                        color="red"
                        onClick={() => refetch()}
                        loading={isFetching}
                        mt="sm"
                    >
                        {t('equipment.retry')}
                    </Button>
                </div>
            ) : (
                <>
                    {/* Search and filters */}
                    <div className="grid min-w-0 grid-cols-1 gap-3 sm:grid-cols-[minmax(0,1fr)_220px]">
                        <TextInput
                            value={search}
                            onChange={(event) => {
                                const value = event.currentTarget.value;
                                setSearch(value);
                            }}
                            leftSection={
                                <HiOutlineMagnifyingGlass size={16} />
                            }
                            placeholder={t('equipment.searchPlaceholder')}
                            aria-label={t('equipment.searchPlaceholder')}
                            radius="md"
                            classNames={inputClasses}
                        />

                        <Select
                            value={statusFilter}
                            onChange={(value) =>
                                setStatusFilter(value ?? 'all')
                            }
                            data={[
                                {
                                    value: 'all',
                                    label: t('equipment.filters.all'),
                                },
                                {
                                    value: 'overdue',
                                    label: t('equipment.status.overdue'),
                                },
                                {
                                    value: 'due_soon',
                                    label: t('equipment.status.due_soon'),
                                },
                                {
                                    value: 'ok',
                                    label: t('equipment.status.ok'),
                                },
                                {
                                    value: 'no_date',
                                    label: t('equipment.status.none'),
                                },
                            ]}
                            radius="md"
                            classNames={inputClasses}
                            aria-label={t('equipment.filters.status')}
                            allowDeselect={false}
                        />
                    </div>

                    {/* Empty state */}
                    {visibleEquipment.length === 0 ? (
                        <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center dark:border-slate-800/80 dark:bg-[#0e1517]">
                            <p className="font-semibold text-slate-700 dark:text-slate-200">
                                {equipment.length === 0
                                    ? t('equipment.empty')
                                    : t('equipment.noResults')}
                            </p>
                        </div>
                    ) : (
                        <>
                            {/* Desktop table */}
                            <div className="hidden md:block overflow-x-auto rounded-2xl border border-slate-200 bg-white dark:border-slate-800/80 dark:bg-[#0e1517]">
                                <Table
                                    verticalSpacing="md"
                                    horizontalSpacing="lg"
                                    highlightOnHover
                                    withTableBorder={false}
                                >
                                    <Table.Thead>
                                        <Table.Tr>
                                            <Table.Th>
                                                {t('equipment.columns.name')}
                                            </Table.Th>
                                            <Table.Th>
                                                {t('equipment.purchaseDate')}
                                            </Table.Th>
                                            <Table.Th>
                                                {t('equipment.lastMaintenance')}
                                            </Table.Th>
                                            <Table.Th>
                                                {t('equipment.nextDue')}
                                            </Table.Th>
                                            <Table.Th>
                                                {t('equipment.columns.status')}
                                            </Table.Th>
                                            <Table.Th className="text-end">
                                                {t('equipment.columns.actions')}
                                            </Table.Th>
                                        </Table.Tr>
                                    </Table.Thead>

                                    <Table.Tbody>
                                        {visibleEquipment.map((item) => (
                                            <Table.Tr key={String(item.id)}>
                                                <Table.Td className="font-bold text-slate-900 dark:text-white">
                                                    {item.name}
                                                </Table.Td>

                                                <Table.Td>
                                                    {item.purchase_date
                                                        ? formatDate(
                                                              item.purchase_date,
                                                              i18n.language
                                                          )
                                                        : '—'}
                                                </Table.Td>

                                                <Table.Td>
                                                    {item.last_maintenance_date
                                                        ? formatDate(
                                                              item.last_maintenance_date,
                                                              i18n.language
                                                          )
                                                        : '—'}
                                                </Table.Td>

                                                <Table.Td>
                                                    {item.next_maintenance_due
                                                        ? formatDate(
                                                              item.next_maintenance_due,
                                                              i18n.language
                                                          )
                                                        : '—'}
                                                </Table.Td>

                                                <Table.Td>
                                                    {item.maintenance_status ? (
                                                        <Badge
                                                            color={
                                                                statusColor[
                                                                    item.maintenance_status
                                                                ]
                                                            }
                                                            variant="light"
                                                            radius="md"
                                                        >
                                                            {statusLabel(item)}
                                                        </Badge>
                                                    ) : (
                                                        <span className="text-sm text-slate-500 dark:text-slate-400">
                                                            {statusLabel(item)}
                                                        </span>
                                                    )}
                                                </Table.Td>

                                                <Table.Td>
                                                    <div className="flex justify-end gap-2">
                                                        <Button
                                                            variant="light"
                                                            color="blue"
                                                            size="compact-sm"
                                                            radius="md"
                                                            onClick={() =>
                                                                openEdit(item)
                                                            }
                                                            leftSection={
                                                                <HiOutlinePencilSquare
                                                                    size={15}
                                                                />
                                                            }
                                                            disabled={
                                                                requestInFlight.current
                                                            }
                                                        >
                                                            {t('common.edit')}
                                                        </Button>

                                                        <Button
                                                            variant="light"
                                                            color="red"
                                                            size="compact-sm"
                                                            radius="md"
                                                            onClick={() =>
                                                                setEquipmentToDelete(
                                                                    item
                                                                )
                                                            }
                                                            leftSection={
                                                                <HiOutlineTrash
                                                                    size={15}
                                                                />
                                                            }
                                                            disabled={
                                                                requestInFlight.current
                                                            }
                                                        >
                                                            {t('common.delete')}
                                                        </Button>
                                                    </div>
                                                </Table.Td>
                                            </Table.Tr>
                                        ))}
                                    </Table.Tbody>
                                </Table>
                            </div>

                            {/* Mobile cards */}
                            <ul className="grid grid-cols-1 gap-3 md:hidden">
                                {visibleEquipment.map((item) => (
                                    <li
                                        key={String(item.id)}
                                        className="rounded-2xl border border-slate-200 bg-white p-4 shadow-smoothCard dark:border-slate-800/80 dark:bg-[#0e1517]"
                                    >
                                        <div className="flex items-start justify-between gap-3">
                                            <h3 className="break-words text-base font-bold text-slate-900 dark:text-white">
                                                {item.name}
                                            </h3>

                                            {item.maintenance_status ? (
                                                <Badge
                                                    color={
                                                        statusColor[
                                                            item.maintenance_status
                                                        ]
                                                    }
                                                    variant="light"
                                                    radius="md"
                                                >
                                                    {statusLabel(item)}
                                                </Badge>
                                            ) : null}
                                        </div>

                                        <dl className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
                                            <div>
                                                <dt className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                                                    {t('equipment.purchaseDate')}
                                                </dt>
                                                <dd className="mt-1 text-sm text-slate-800 dark:text-slate-200">
                                                    {item.purchase_date
                                                        ? formatDate(
                                                              item.purchase_date,
                                                              i18n.language
                                                          )
                                                        : '—'}
                                                </dd>
                                            </div>

                                            <div>
                                                <dt className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                                                    {t('equipment.lastMaintenance')}
                                                </dt>
                                                <dd className="mt-1 text-sm text-slate-800 dark:text-slate-200">
                                                    {item.last_maintenance_date
                                                        ? formatDate(
                                                              item.last_maintenance_date,
                                                              i18n.language
                                                          )
                                                        : '—'}
                                                </dd>
                                            </div>

                                            <div className="sm:col-span-2">
                                                <dt className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                                                    {t('equipment.nextDue')}
                                                </dt>
                                                <dd className="mt-1 text-sm text-slate-800 dark:text-slate-200">
                                                    {item.next_maintenance_due
                                                        ? formatDate(
                                                              item.next_maintenance_due,
                                                              i18n.language
                                                          )
                                                        : '—'}
                                                </dd>
                                            </div>
                                        </dl>

                                        <div className="mt-4 grid grid-cols-2 gap-2">
                                            <Button
                                                variant="light"
                                                color="blue"
                                                radius="md"
                                                onClick={() =>
                                                    openEdit(item)
                                                }
                                                disabled={
                                                    requestInFlight.current
                                                }
                                            >
                                                {t('common.edit')}
                                            </Button>

                                            <Button
                                                variant="light"
                                                color="red"
                                                radius="md"
                                                onClick={() =>
                                                    setEquipmentToDelete(item)
                                                }
                                                disabled={
                                                    requestInFlight.current
                                                }
                                            >
                                                {t('common.delete')}
                                            </Button>
                                        </div>
                                    </li>
                                ))}
                            </ul>
                        </>
                    )}
                </>
            )}

            {/* Create / Edit modal */}
            <Modal
                opened={isModalOpen}
                onClose={closeModal}
                title={t(
                    editingEquipment
                        ? 'equipment.editTitle'
                        : 'equipment.createTitle'
                )}
                centered
                radius="lg"
                closeOnClickOutside={!requestInFlight.current}
                closeOnEscape={!requestInFlight.current}
                withCloseButton={!requestInFlight.current}
                classNames={{
                    header: 'dark:!bg-[#0e1517]',
                    content: 'dark:!bg-[#0e1517]',
                }}
            >
                <form
                    onSubmit={handleSubmit}
                    className="space-y-4"
                >
                    {/* Equipment name */}
                    <TextInput
                        label={t('equipment.columns.name')}
                        value={formValues.name}
                        onChange={(event) => {
                            const name = event.currentTarget.value;

                            setFormValues((current) => ({
                                ...current,
                                name,
                            }));
                        }}
                        required
                        radius="md"
                        classNames={inputClasses}
                    />

                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                        {/* Purchase date */}
                        <TextInput
                            label={t('equipment.purchaseDate')}
                            type="date"
                            value={formValues.purchase_date}
                            onChange={(event) => {
                                const purchaseDate =
                                    event.currentTarget.value;

                                setFormValues((current) => ({
                                    ...current,
                                    purchase_date: purchaseDate,
                                }));
                            }}
                            radius="md"
                            classNames={inputClasses}
                        />

                        {/* Last maintenance date */}
                        <TextInput
                            label={t('equipment.lastMaintenance')}
                            type="date"
                            value={formValues.last_maintenance_date}
                            onChange={(event) => {
                                const lastMaintenanceDate =
                                    event.currentTarget.value;

                                setFormValues((current) => ({
                                    ...current,
                                    last_maintenance_date:
                                        lastMaintenanceDate,
                                }));
                            }}
                            radius="md"
                            classNames={inputClasses}
                        />

                        {/* Next maintenance date */}
                        <TextInput
                            label={t('equipment.nextDue')}
                            type="date"
                            value={formValues.next_maintenance_due}
                            min={
                                formValues.last_maintenance_date ||
                                undefined
                            }
                            onChange={(event) => {
                                const nextMaintenanceDue =
                                    event.currentTarget.value;

                                setFormValues((current) => ({
                                    ...current,
                                    next_maintenance_due:
                                        nextMaintenanceDue,
                                }));
                            }}
                            radius="md"
                            classNames={inputClasses}
                        />
                    </div>

                    {/* Validation error */}
                    {formError ? (
                        <p
                            role="alert"
                            className="text-sm font-semibold text-rose-600 dark:text-rose-400"
                        >
                            {formError}
                        </p>
                    ) : null}

                    {/* Actions */}
                    <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                        <Button
                            variant="default"
                            onClick={closeModal}
                            disabled={requestInFlight.current}
                            radius="md"
                        >
                            {t('common.cancel')}
                        </Button>

                        <Button
                            type="submit"
                            loading={isSaving}
                            disabled={requestInFlight.current}
                            radius="md"
                            className="bg-[#85F40F] text-brand-950 font-bold"
                        >
                            {t(
                                editingEquipment
                                    ? 'common.save'
                                    : 'equipment.create'
                            )}
                        </Button>
                    </div>
                </form>
            </Modal>

            {/* Delete confirmation modal */}
            <Modal
                opened={equipmentToDelete !== null}
                onClose={() => {
                    if (!deleteLocked.current) {
                        setEquipmentToDelete(null);
                    }
                }}
                title={t('equipment.deleteConfirmTitle')}
                centered
                size="sm"
                radius="lg"
                closeOnClickOutside={!deleteLocked.current}
                closeOnEscape={!deleteLocked.current}
                withCloseButton={!deleteLocked.current}
            >
                <p className="text-sm text-slate-600 dark:text-slate-300">
                    {t('equipment.deleteConfirmMessage')}{' '}
                    <strong>{equipmentToDelete?.name}</strong>?
                </p>

                <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                    <Button
                        variant="default"
                        onClick={() => setEquipmentToDelete(null)}
                        disabled={deleteLocked.current}
                        radius="md"
                    >
                        {t('common.cancel')}
                    </Button>

                    <Button
                        color="red"
                        onClick={handleConfirmDelete}
                        loading={deleteLocked.current}
                        disabled={deleteLocked.current}
                        radius="md"
                    >
                        {t('common.delete')}
                    </Button>
                </div>
            </Modal>
        </section>
    );
};

export default Equipment;
