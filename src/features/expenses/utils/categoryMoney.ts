import { decimalStringToMinorUnits } from '@/shared/utils/money';

export function rankCategoryTotals(
    totals: Readonly<Record<string, string>>,
): Array<{ category: string; minor: bigint }> {
    return Object.entries(totals).map(([category, value]) => ({
        category,
        minor: decimalStringToMinorUnits(value) ?? globalThis.BigInt(0),
    })).sort((left, right) => left.minor === right.minor
        ? left.category.localeCompare(right.category)
        : left.minor > right.minor ? -1 : 1);
}

export function compareCategoryTotals(left: string, right: string) {
    const leftMinor = decimalStringToMinorUnits(left);
    const rightMinor = decimalStringToMinorUnits(right);
    if (leftMinor === null || rightMinor === null) return null;
    return leftMinor === rightMinor ? 0 : leftMinor > rightMinor ? 1 : -1;
}

export function expensePercentage(part: string | bigint, total: string | bigint) {
    const partMinor = typeof part === 'bigint' ? part : decimalStringToMinorUnits(part);
    const totalMinor = typeof total === 'bigint' ? total : decimalStringToMinorUnits(total);
    if (partMinor === null || totalMinor === null || totalMinor === globalThis.BigInt(0)) return null;
    return Number((partMinor * globalThis.BigInt(10000)) / totalMinor) / 100;
}
