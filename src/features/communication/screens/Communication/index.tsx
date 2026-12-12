'use client';

import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Badge, Button, Card, Tabs, Text, Textarea } from '@mantine/core';
import { FiEdit2, FiMessageCircle, FiRefreshCw, FiSave, FiX } from 'react-icons/fi';
import  useAuth  from '../../../auth/hooks/useAuth';
import {
    useMessageTemplatesQuery,
    useSegmentedMembersQuery,
    useUpdateMessageTemplateMutation,
} from '@/features/communication/api/communicationQueries';
import { SEGMENT_CATEGORIES, type SegmentCategory } from '@/features/communication/types';
import {
    TEMPLATE_MAX_LENGTH,
    TEMPLATE_PLACEHOLDERS,
    validateTemplateInput,
} from '@/features/communication/validation/templateValidation';

const CATEGORY_BADGE_COLOR: Record<SegmentCategory, string> = {
    new: 'green',
    inactive: 'gray',
    expiring: 'orange',
    expired: 'red',
};

const Communication = () => {
    const { t, i18n } = useTranslation();
    const { user } = useAuth();
    const isOwner = user?.role === 'owner';

    const language = i18n.resolvedLanguage || i18n.language || 'en';
    const locale = language.toLowerCase().startsWith('ar') ? 'ar-EG' : 'en-US';

    const segmentedQuery = useSegmentedMembersQuery();
    const templatesQuery = useMessageTemplatesQuery();
    const updateTemplateMutation = useUpdateMessageTemplateMutation();

    const [activeCategory, setActiveCategory] = useState<SegmentCategory>('new');
    const [searchQuery, setSearchQuery] = useState('');
    const [editingTemplate, setEditingTemplate] = useState(false);
    const [draftTemplate, setDraftTemplate] = useState('');
    const [templateError, setTemplateError] = useState<string | null>(null);

    const activeMembers = useMemo(() => {
        const list = segmentedQuery.data?.[activeCategory] ?? [];
        const q = searchQuery.trim().toLowerCase();
        if (!q) return list;
        return list.filter(
            (m) => m.name.toLowerCase().includes(q) || m.phone.toLowerCase().includes(q),
        );
    }, [segmentedQuery.data, activeCategory, searchQuery]);

    const activeTemplateText = useMemo(() => {
        const match = templatesQuery.data?.find((tpl) => tpl.category === activeCategory);
        return match?.template_text ?? '';
    }, [templatesQuery.data, activeCategory]);

    const handleCategoryChange = (value: string | null) => {
        if (!value || !SEGMENT_CATEGORIES.includes(value as SegmentCategory)) return;
        setActiveCategory(value as SegmentCategory);
        setEditingTemplate(false);
        setTemplateError(null);
    };

    const startEditing = () => {
        setDraftTemplate(activeTemplateText);
        setTemplateError(null);
        setEditingTemplate(true);
    };

    const insertPlaceholder = (placeholder: string) => {
        setDraftTemplate((prev) => `${prev}${prev && !prev.endsWith(' ') ? ' ' : ''}${placeholder}`);
    };

    const saveTemplate = async () => {
        setTemplateError(null);
        const validation = validateTemplateInput(activeCategory, draftTemplate);
        if (!validation.valid) {
            setTemplateError(validation.error);
            return;
        }

        try {
            await updateTemplateMutation.mutateAsync({
                category: validation.category,
                template_text: validation.template_text,
            });
            setEditingTemplate(false);
        } catch (err) {
            setTemplateError(
                err instanceof Error ? err.message : t('communication.errors.templateSaveFailed', 'Failed to save template.'),
            );
        }
    };

    const formatDate = (value: string | null) => {
        if (!value) return '—';
        const dateOnly = value.slice(0, 10);
        const parsed = new Date(`${dateOnly}T00:00:00`);
        if (Number.isNaN(parsed.getTime())) return value;
        return new Intl.DateTimeFormat(locale, { dateStyle: 'medium' }).format(parsed);
    };

    return (
        <div className="space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <div>
                    <h2 className="text-2xl font-bold text-slate-800 dark:text-white">
                        {t('communication.title', 'Segmentation & Outreach')}
                    </h2>
                    <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
                        {t('communication.description', 'Reach out to segmented members via WhatsApp using customized templates.')}
                    </p>
                </div>

                <input
                    type="search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder={t('communication.searchPlaceholder', 'Search by name or phone...')}
                    aria-label={t('communication.searchPlaceholder', 'Search by name or phone...')}
                    className="w-full sm:w-64 px-3.5 py-2 rounded-xl text-sm bg-white dark:bg-[#0e1517] border border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#85F40F]/50"
                />
            </div>

            <Tabs value={activeCategory} onChange={handleCategoryChange}>
                <Tabs.List className="border-b border-slate-200 dark:border-slate-700">
                    {SEGMENT_CATEGORIES.map((category) => (
                        <Tabs.Tab key={category} value={category}>
                            <span>{t(`communication.${category}`, category)}</span>
                            <Badge
                                size="sm"
                                variant="light"
                                color={activeCategory === category ? 'lime' : 'gray'}
                                className="ms-2"
                            >
                                {segmentedQuery.data?.[category]?.length ?? 0}
                            </Badge>
                        </Tabs.Tab>
                    ))}
                </Tabs.List>
            </Tabs>

            {segmentedQuery.isLoading ? (
                <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3" aria-busy="true">
                    {[1, 2, 3].map((n) => (
                        <div key={n} className="h-44 rounded-xl bg-slate-100 dark:bg-slate-800/50 animate-pulse" />
                    ))}
                </div>
            ) : segmentedQuery.isError ? (
                <Card className="rounded-xl border border-red-200 dark:border-red-900/40 bg-white dark:bg-[#0e1517] py-8 text-center space-y-3">
                    <Text fw={600} className="text-red-600 dark:text-red-400">
                        {segmentedQuery.error instanceof Error
                            ? segmentedQuery.error.message
                            : t('communication.errors.loadFailed', 'Failed to load segmented members.')}
                    </Text>
                    <div className="flex justify-center">
                        <Button
                            variant="light"
                            leftSection={<FiRefreshCw size={15} />}
                            onClick={() => void segmentedQuery.refetch()}
                        >
                            {t('common.retry', 'Retry')}
                        </Button>
                    </div>
                </Card>
            ) : activeMembers.length === 0 ? (
                <Card className="rounded-xl border border-dashed border-slate-300 bg-white py-10 text-center dark:border-slate-700 dark:bg-[#0e1517]">
                    <Text fw={600} className="text-slate-700 dark:text-slate-200">
                        {t('communication.noMembers', 'No members in this segment')}
                    </Text>
                    <Text size="sm" c="dimmed" className="mt-1">
                        {t('communication.noMembersDescription', 'Members matching this segment criteria will appear here.')}
                    </Text>
                </Card>
            ) : (
                <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
                    {activeMembers.map((member) => (
                        <Card
                            key={member.id}
                            className="rounded-xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-[#0e1517] flex flex-col justify-between"
                        >
                            <div>
                                <div className="flex items-start justify-between gap-3">
                                    <div className="min-w-0">
                                        <Text fw={700} className="truncate text-slate-800 dark:text-white">
                                            {member.name}
                                        </Text>
                                        <Text size="sm" c="dimmed" dir="ltr" className="mt-0.5 text-start">
                                            {member.phone}
                                        </Text>
                                    </div>
                                    <Badge color={CATEGORY_BADGE_COLOR[member.category]} variant="light">
                                        {t(`communication.${member.category}`, member.category)}
                                    </Badge>
                                </div>

                                <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-2 text-xs">
                                    <div>
                                        <dt className="text-slate-500 dark:text-slate-400">
                                            {t('communication.endDate', 'Subscription End')}
                                        </dt>
                                        <dd className="mt-0.5 font-medium text-slate-800 dark:text-slate-200">
                                            {formatDate(member.subscription_end_date)}
                                        </dd>
                                    </div>
                                    <div>
                                        <dt className="text-slate-500 dark:text-slate-400">
                                            {t('communication.lastAttendance', 'Last Attendance')}
                                        </dt>
                                        <dd className="mt-0.5 font-medium text-slate-800 dark:text-slate-200">
                                            {formatDate(member.last_attendance)}
                                        </dd>
                                    </div>
                                </dl>

                                <p className="mt-3 text-xs text-slate-600 dark:text-slate-300 bg-slate-50 dark:bg-slate-900/60 rounded-lg p-2.5 line-clamp-3">
                                    {member.message}
                                </p>
                            </div>

                            <Button
                                component={member.whatsapp_url ? 'a' : 'button'}
                                href={member.whatsapp_url ?? undefined}
                                target={member.whatsapp_url ? '_blank' : undefined}
                                rel={member.whatsapp_url ? 'noopener noreferrer' : undefined}
                                leftSection={<FiMessageCircle size={16} />}
                                variant="light"
                                color="green"
                                fullWidth
                                className="mt-4"
                                disabled={!member.whatsapp_url}
                            >
                                {member.whatsapp_url
                                    ? t('communication.sendWhatsApp', 'Send WhatsApp')
                                    : t('communication.invalidPhone', 'Invalid WhatsApp Number')}
                            </Button>
                        </Card>
                    ))}
                </div>
            )}

            {/* Message Templates Section */}
            <Card className="rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-[#0e1517]">
                <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                        <Text fw={700} className="text-slate-800 dark:text-white">
                            {t('communication.messageTemplates', 'Message Templates')}
                        </Text>
                        <Text size="sm" c="dimmed">
                            {t(`communication.${activeCategory}`, activeCategory)}
                            {!isOwner && ` · ${t('communication.readOnlyTemplate', 'Read-only (Owner only)')}`}
                        </Text>
                    </div>
                    {isOwner && !editingTemplate && (
                        <Button
                            variant="light"
                            onClick={startEditing}
                            leftSection={<FiEdit2 size={15} />}
                            disabled={templatesQuery.isLoading}
                        >
                            {t('communication.editTemplate', 'Edit Template')}
                        </Button>
                    )}
                </div>

                {templatesQuery.isLoading ? (
                    <div className="mt-4 h-16 rounded-lg bg-slate-100 dark:bg-slate-800/50 animate-pulse" />
                ) : editingTemplate && isOwner ? (
                    <div className="mt-4 space-y-3">
                        <div className="flex flex-wrap items-center gap-2">
                            <span className="text-xs text-slate-500 dark:text-slate-400">
                                {t('communication.placeholders', 'Placeholders:')}
                            </span>
                            {TEMPLATE_PLACEHOLDERS.map((placeholder) => (
                                <button
                                    key={placeholder}
                                    type="button"
                                    onClick={() => insertPlaceholder(placeholder)}
                                    className="px-2 py-0.5 rounded-md text-xs font-mono bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors"
                                >
                                    {placeholder}
                                </button>
                            ))}
                        </div>

                        <Textarea
                            value={draftTemplate}
                            onChange={(event) => setDraftTemplate(event.currentTarget.value)}
                            minRows={3}
                            maxRows={7}
                            maxLength={TEMPLATE_MAX_LENGTH}
                            aria-label={t('communication.messageTemplates', 'Message Templates')}
                        />

                        {templateError && (
                            <p role="alert" className="text-xs text-red-600 dark:text-red-400">
                                {templateError}
                            </p>
                        )}

                        <div className="flex items-center justify-between gap-2">
                            <span className="text-xs text-slate-400">
                                {draftTemplate.length}/{TEMPLATE_MAX_LENGTH}
                            </span>
                            <div className="flex gap-2">
                                <Button
                                    variant="default"
                                    onClick={() => {
                                        setEditingTemplate(false);
                                        setTemplateError(null);
                                    }}
                                    leftSection={<FiX size={16} />}
                                >
                                    {t('common.cancel', 'Cancel')}
                                </Button>
                                <Button
                                    onClick={() => void saveTemplate()}
                                    loading={updateTemplateMutation.isPending}
                                    leftSection={<FiSave size={16} />}
                                    disabled={!draftTemplate.trim()}
                                >
                                    {t('common.save', 'Save')}
                                </Button>
                            </div>
                        </div>
                    </div>
                ) : (
                    <Text size="sm" className="mt-4 whitespace-pre-wrap text-slate-700 dark:text-slate-300">
                        {activeTemplateText || t('communication.noTemplate', 'No template configured.')}
                    </Text>
                )}
            </Card>
        </div>
    );
};

export default Communication;
