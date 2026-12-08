import React from 'react';
import { useTranslation } from 'react-i18next';
import { Card, Stack, Group, Text, Badge, ThemeIcon } from '@mantine/core';
import { FiClock } from 'react-icons/fi';

type ExpenseCategoriesListProps = {
    isDarkMode: boolean;
};

/**
 * Isolated placeholder for Expense Category Breakdown.
 * Blocked on backend endpoint: GET /api/expenses/category-summary?from&to
 * Must not aggregate multiple monthly-summary requests or display mock totals.
 */
const ExpenseCategoriesList = ({ isDarkMode }: ExpenseCategoriesListProps) => {
    const { t } = useTranslation();

    return (
        <Card
            radius="lg"
            p="lg"
            style={{
                backgroundColor: isDarkMode ? '#0e1517' : '#ffffff',
                borderColor: isDarkMode ? 'rgba(51, 65, 85, 0.8)' : '#e2e8f0',
                borderRadius: '16px',
            }}
            className="border shadow-smoothCard"
        >
            <Stack gap="xs">
                <Group justify="space-between" align="center" wrap="wrap">
                    <Group gap="xs">
                        <ThemeIcon size={28} radius="md" color="amber" variant="light">
                            <FiClock size={15} />
                        </ThemeIcon>
                        <Text size="sm" fw={800} style={{ color: isDarkMode ? '#ffffff' : '#0f172a' }}>
                            {t('finance.expenseCategoriesTitle', 'Expense Category Breakdown')}
                        </Text>
                    </Group>
                    <Badge variant="light" color="amber" radius="md" size="sm">
                        {t('finance.pendingBackend', 'Pending Backend Integration')}
                    </Badge>
                </Group>
                <Text size="xs" c="dimmed" className="leading-relaxed">
                    {t(
                        'finance.expenseCategoriesPendingDesc',
                        'Range-based expense category totals will appear here once GET /api/expenses/category-summary?from&to is available.',
                    )}
                </Text>
            </Stack>
        </Card>
    );
};

export default ExpenseCategoriesList;
