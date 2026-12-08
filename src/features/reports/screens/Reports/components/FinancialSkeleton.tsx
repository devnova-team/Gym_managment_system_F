import React from 'react';
import { Box, Stack, Card, Group, Skeleton, Grid } from '@mantine/core';

type FinancialSkeletonProps = {
    isDarkMode: boolean;
};

const FinancialSkeleton = ({ isDarkMode }: FinancialSkeletonProps) => {
    const cardStyle = {
        backgroundColor: isDarkMode ? '#0e1517' : '#ffffff',
        borderColor: isDarkMode ? 'rgba(51, 65, 85, 0.8)' : '#e2e8f0',
        borderRadius: '16px',
    };

    return (
        <Box className="w-full pb-10 animate-pulse transition-all duration-300 ease-in-out">
            <Stack gap="lg">
                <Card radius="lg" p={{ base: 'md', sm: 'xl' }} style={cardStyle} className="border shadow-smoothCard">
                    <Group justify="space-between" align="center" gap="md" wrap="wrap">
                        <Stack gap={8} className="flex-1 min-w-60">
                            <Skeleton height={26} width="45%" radius="xl" />
                            <Skeleton height={14} width="65%" radius="xl" />
                        </Stack>
                        <Skeleton height={34} width={120} radius="md" />
                    </Group>
                </Card>

                <Card radius="lg" p="md" style={cardStyle} className="border">
                    <Group gap="xs">
                        <Skeleton height={28} width={90} radius="xl" />
                        <Skeleton height={28} width={90} radius="xl" />
                        <Skeleton height={28} width={90} radius="xl" />
                        <Skeleton height={28} width={90} radius="xl" />
                    </Group>
                </Card>

                <Grid gap="md">
                    {Array.from({ length: 6 }).map((_, idx) => (
                        <Grid.Col key={idx} span={{ base: 12, sm: 6, lg: 4 }}>
                            <Card radius="lg" p="lg" style={cardStyle} className="border space-y-3">
                                <Group justify="space-between" align="flex-start">
                                    <Stack gap={6} className="flex-1">
                                        <Skeleton height={12} width="55%" radius="xl" />
                                        <Skeleton height={10} width="70%" radius="xl" />
                                    </Stack>
                                    <Skeleton height={38} width={38} circle />
                                </Group>
                                <Skeleton height={26} width="60%" radius="xl" />
                                <Skeleton height={18} width={90} radius="xl" />
                            </Card>
                        </Grid.Col>
                    ))}
                </Grid>

                <Card radius="lg" p="lg" style={cardStyle} className="border space-y-3">
                    {Array.from({ length: 5 }).map((_, idx) => (
                        <Skeleton key={idx} height={36} radius="md" />
                    ))}
                </Card>
            </Stack>
        </Box>
    );
};

export default FinancialSkeleton;
