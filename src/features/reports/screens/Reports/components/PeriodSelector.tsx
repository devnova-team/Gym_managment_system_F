import React, { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Card, Button, Text } from '@mantine/core';
import { FiCalendar, FiCheck } from 'react-icons/fi';
import DateField from '@/shared/components/ui/Forms/DateField';
import { getReportPeriods } from '@/features/reports/screens/Reports/constants/reportsFilters';
import { isValidFinancialRange } from '@/features/reports/domain/financialPeriods';
import type { FinancialDateRange, ReportPeriodPreset } from '@/features/reports/types';

type PeriodSelectorProps = {
    selectedPeriod: ReportPeriodPreset;
    onSelectPeriod: (period: ReportPeriodPreset) => void;
    customRange: FinancialDateRange;
    onApplyCustomRange: (range: FinancialDateRange) => void;
    isDarkMode: boolean;
};

const PeriodSelector = ({
    selectedPeriod,
    onSelectPeriod,
    customRange,
    onApplyCustomRange,
    isDarkMode,
}: PeriodSelectorProps) => {
    const { t } = useTranslation();
    const [draftRange, setDraftRange] = useState<FinancialDateRange>(customRange);
    const [isCustomOpen, setIsCustomOpen] = useState(selectedPeriod === 'custom');

    const periods = useMemo(() => getReportPeriods(t), [t]);
    const isDraftValid = isValidFinancialRange(draftRange);

    const handlePresetClick = (key: ReportPeriodPreset) => {
        if (key === 'custom') {
            setDraftRange(customRange);
            setIsCustomOpen(true);
            return;
        }
        setIsCustomOpen(false);
        onSelectPeriod(key);
    };

    const handleApply = () => {
        if (!isDraftValid) return;
        onApplyCustomRange(draftRange);
    };

    return (
        <Card
            radius="lg"
            p="md"
            style={{
                backgroundColor: isDarkMode ? '#0e1517' : '#ffffff',
                borderColor: isDarkMode ? 'rgba(51, 65, 85, 0.8)' : '#e2e8f0',
                borderRadius: '16px',
                boxShadow: '0 4px 20px -2px rgba(0, 0, 0, 0.05)',
            }}
            className="border shadow-smoothCard space-y-3"
        >
            <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-2 sm:gap-1.5">
                <span className="text-xs font-bold text-slate-400 dark:text-slate-500 me-2 flex items-center gap-1.5 ps-1">
                    <FiCalendar size={14} className="text-[#85F40F]" />
                    {t('finance.period', 'Reporting Period')}:
                </span>
                <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:items-center sm:gap-1.5">
                    {periods.map((p) => {
                        const isActive = p.key === 'custom'
                            ? selectedPeriod === 'custom' || isCustomOpen
                            : selectedPeriod === p.key && !isCustomOpen;
                        return (
                            <Button
                                key={p.key}
                                size="xs"
                                radius="xl"
                                variant={isActive ? 'filled' : 'default'}
                                onClick={() => handlePresetClick(p.key)}
                                style={
                                    isActive
                                        ? {
                                            background: 'linear-gradient(to right, #85F40F, #6CC80A)',
                                            color: '#061400',
                                            boxShadow: '0 0 15px rgba(133, 244, 15, 0.35)',
                                            fontWeight: 900,
                                            border: 'none',
                                        }
                                        : {
                                            backgroundColor: isDarkMode ? '#1e293b' : '#f1f5f9',
                                            color: isDarkMode ? '#cbd5e1' : '#475569',
                                            border: isDarkMode ? '1px solid rgba(255,255,255,0.08)' : '1px solid #e2e8f0',
                                            fontWeight: 700,
                                        }
                                }
                                className="transition-all cursor-pointer"
                            >
                                {p.label}
                            </Button>
                        );
                    })}
                </div>
            </div>

            {isCustomOpen && (
                <div className="pt-3 border-t border-slate-100 dark:border-slate-800/80 flex flex-col sm:flex-row items-stretch sm:items-end gap-3">
                    <div className="flex-1">
                        <DateField
                            name="from"
                            label={t('finance.startDate', 'Start Date')}
                            value={draftRange.from}
                            onChange={(val: string) => setDraftRange((prev) => ({ ...prev, from: val }))}
                            isDarkMode={isDarkMode}
                            required
                        />
                    </div>
                    <div className="flex-1">
                        <DateField
                            name="to"
                            label={t('finance.endDate', 'End Date')}
                            value={draftRange.to}
                            onChange={(val: string) => setDraftRange((prev) => ({ ...prev, to: val }))}
                            isDarkMode={isDarkMode}
                            required
                        />
                    </div>
                    <Button
                        size="sm"
                        radius="md"
                        disabled={!isDraftValid}
                        onClick={handleApply}
                        leftSection={<FiCheck size={15} />}
                        style={{
                            background: isDraftValid ? 'linear-gradient(to right, #85F40F, #6CC80A)' : undefined,
                            color: isDraftValid ? '#061400' : undefined,
                            fontWeight: 800,
                        }}
                    >
                        {t('common.apply', 'Apply Range')}
                    </Button>
                </div>
            )}

            {isCustomOpen && !isDraftValid && (
                <Text size="xs" c="red" fw={600}>
                    {t('finance.errors.dateRangeInvalid', 'Please select a valid date range where Start Date is on or before End Date.')}
                </Text>
            )}
        </Card>
    );
};

export default PeriodSelector;
