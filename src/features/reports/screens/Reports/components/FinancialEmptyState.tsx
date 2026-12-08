import React from 'react';
import { useTranslation } from 'react-i18next';
import { Card, Stack, Text, Title, ThemeIcon, Button } from '@mantine/core';
import { RiFileList3Line, RiCalendarCheckLine } from 'react-icons/ri';

type FinancialEmptyStateProps = {
    onSelectMonthly: () => void;
    isDarkMode: boolean;
};

const FinancialEmptyState = ({ onSelectMonthly, isDarkMode }: FinancialEmptyStateProps) => {
    const { t } = useTranslation();

    return (
        <Card
            radius="xl"
            p={{ base: 'lg', sm: 'xl' }}
            style={{
                backgroundColor: isDarkMode ? '#0e1517' : '#ffffff',
                borderColor: isDarkMode ? 'rgba(51, 65, 85, 0.8)' : '#e2e8f0',
                borderRadius: '20px',
                boxShadow: '0 4px 20px -2px rgba(0, 0, 0, 0.05)',
            }}
            className="border text-center max-w-xl mx-auto my-6"
        >
            <Stack align="center" gap="md">
                <ThemeIcon
                    radius="lg"
                    size={58}
                    style={{
                        backgroundColor: 'rgba(245, 158, 11, 0.15)',
                        color: '#f59e0b',
                        borderRadius: '18px',
                    }}
                    className="shadow-md shadow-amber-500/10 mx-auto"
                >
                    <RiFileList3Line size={30} />
                </ThemeIcon>

                <Stack gap={4} className="max-w-md mx-auto">
                    <Title
                        order={3}
                        style={{
                            color: isDarkMode ? '#ffffff' : '#1e293b',
                            fontFamily: 'Inter, sans-serif',
                        }}
                        className="text-base sm:text-lg font-black"
                    >
                        {t('finance.noFinancialData', 'No financial activity for this period')}
                    </Title>
                    <Text
                        size="xs"
                        style={{ color: isDarkMode ? '#94a3b8' : '#64748b' }}
                        className="leading-relaxed"
                    >
                        {t(
                            'finance.noFinancialDataDesc',
                            'No paid subscriptions, store sales, or operating expenses were recorded during the selected dates.',
                        )}
                    </Text>
                </Stack>

                <Button
                    onClick={onSelectMonthly}
                    size="sm"
                    radius="md"
                    leftSection={<RiCalendarCheckLine size={17} />}
                    style={{
                        backgroundColor: '#85F40F',
                        color: '#061400',
                        fontWeight: 800,
                    }}
                >
                    {t('finance.switchToMonthly', 'View Current Month')}
                </Button>
            </Stack>
        </Card>
    );
};

export default FinancialEmptyState;
