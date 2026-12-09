import React from 'react';
import { useTranslation } from 'react-i18next';
import { Card, Group, Stack, Title, Text, Button, Badge, Menu } from '@mantine/core';
import { FiCalendar, FiFileText } from 'react-icons/fi';
import type { ResolvedReportPeriod } from '@/features/reports/types';

type ReportsHeaderProps = {
    resolvedPeriod: ResolvedReportPeriod;
    canExport: boolean;
    onExportPDF: (language: 'ar' | 'en') => void;
    isDarkMode: boolean;
};

const ReportsHeader = ({
    resolvedPeriod,
    canExport,
    onExportPDF,
    isDarkMode,
}: ReportsHeaderProps) => {
    const { t } = useTranslation();

    return (
        <Card
            radius="lg"
            p={{ base: 'md', sm: 'xl' }}
            style={{
                backgroundColor: isDarkMode ? '#0e1517' : '#ffffff',
                borderColor: isDarkMode ? 'rgba(133, 244, 15, 0.25)' : 'rgba(226, 232, 240, 0.8)',
                borderRadius: '16px',
            }}
            className="border shadow-[0_10px_30px_-5px_rgba(133,244,15,0.18),0_4px_15px_-3px_rgba(108,200,10,0.15)] dark:shadow-[0_12px_35px_-8px_rgba(133,244,15,0.22),0_4px_15px_-3px_rgba(108,200,10,0.2)]"
        >
            <Group justify="space-between" align="center" gap="md" wrap="wrap">
                <Stack gap={6} className="min-w-0">
                    <Group gap="xs" wrap="wrap">
                        <Title
                            style={{
                                color: isDarkMode ? '#ffffff' : '#1e293b',
                                fontFamily: 'Inter, sans-serif',
                            }}
                            className="text-xl sm:text-2xl font-black tracking-tight"
                        >
                            {t('finance.financialSummary', 'Executive Financial Summary')}
                        </Title>
                        <Badge
                            variant="light"
                            color="lime"
                            radius="md"
                            leftSection={<FiCalendar size={12} />}
                        >
                            {resolvedPeriod.range.from} → {resolvedPeriod.range.to}
                        </Badge>
                    </Group>
                    <Text
                        size="sm"
                        style={{ color: isDarkMode ? '#94a3b8' : '#64748b' }}
                        className="text-xs sm:text-sm font-medium"
                    >
                        {t(
                            'finance.financialSubtitle',
                            'Authoritative owner overview of subscription revenue, store sales, operating expenses, and net profit.',
                        )}
                    </Text>
                </Stack>

                <div className="w-full md:w-auto flex items-center justify-end gap-2">
                    <Menu shadow="md" width={190} position="bottom-end">
                        <Menu.Target>
                            <Button
                                variant="default"
                                size="sm"
                                radius="md"
                                disabled={!canExport}
                                leftSection={<FiFileText size={16} />}
                                style={{
                                    backgroundColor: isDarkMode ? '#1e293b' : '#f1f5f9',
                                    color: isDarkMode ? '#f8fafc' : '#334155',
                                    borderColor: isDarkMode ? '#334155' : '#e2e8f0',
                                }}
                                className="font-semibold transition-all hover:opacity-90"
                            >
                                {t('finance.exportPdf', 'Download PDF')}
                            </Button>
                        </Menu.Target>
                        <Menu.Dropdown className="dark:bg-[#0e1517]! dark:border-slate-800!">
                            <Menu.Label className="dark:text-slate-400!">
                                {t('finance.pdfLanguage', 'PDF Language')}
                            </Menu.Label>
                            <Menu.Item
                                onClick={() => onExportPDF('ar')}
                                className="dark:text-slate-200!"
                            >
                                العربية
                            </Menu.Item>
                            <Menu.Item
                                onClick={() => onExportPDF('en')}
                                className="dark:text-slate-200!"
                            >
                                English
                            </Menu.Item>
                        </Menu.Dropdown>
                    </Menu>
                </div>
            </Group>
        </Card>
    );
};

export default ReportsHeader;
