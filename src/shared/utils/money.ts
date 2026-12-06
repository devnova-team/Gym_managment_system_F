export type MoneyLocale = 'en' | 'ar';

export function decimalStringToMinorUnits(value: unknown): bigint | null {
    if (typeof value !== 'string' || !/^\d+(?:\.\d{1,2})?$/.test(value)) return null;
    const [whole, fraction = ''] = value.split('.');
    const digits = `${whole}${fraction.padEnd(2, '0')}`;
    if (!/^\d+$/.test(digits)) return null;
    try {
        return globalThis.BigInt(digits);
    } catch {
        return null;
    }
}

export function sumMinorUnits(values: readonly unknown[]): bigint | null {
    let total = globalThis.BigInt(0);
    for (const value of values) {
        const minor = decimalStringToMinorUnits(value);
        if (minor === null) return null;
        total += minor;
    }
    return total;
}

export function minorUnitsToDecimal(minor: bigint) {
    const negative = minor < globalThis.BigInt(0);
    const absolute = negative ? -minor : minor;
    const whole = absolute / globalThis.BigInt(100);
    const fraction = (absolute % globalThis.BigInt(100)).toString().padStart(2, '0');
    return `${negative ? '-' : ''}${whole}.${fraction}`;
}

export function formatEgpMoney(value: string | number | bigint, locale: MoneyLocale = 'en') {
    let decimal: string;
    if (typeof value === 'bigint') decimal = minorUnitsToDecimal(value);
    else if (typeof value === 'number') {
        if (!Number.isFinite(value)) return locale === 'ar' ? 'غير صالح ج.م' : 'Invalid EGP';
        decimal = value.toFixed(2);
    } else {
        const minor = decimalStringToMinorUnits(value);
        if (minor === null) return locale === 'ar' ? 'غير صالح ج.م' : 'Invalid EGP';
        decimal = minorUnitsToDecimal(minor);
    }
    const [whole, fraction] = decimal.split('.');
    const formattedWhole = new Intl.NumberFormat(locale === 'ar' ? 'ar-EG' : 'en-EG', {
        useGrouping: true,
        maximumFractionDigits: 0,
    }).format(Number(whole));
    return locale === 'ar'
        ? `${formattedWhole}.${new Intl.NumberFormat('ar-EG', { useGrouping: false }).format(Number(fraction))} ج.م`
        : `${formattedWhole}.${fraction} EGP`;
}
