// URL values are user input: validate, and fall back to something safe.
// `string | null` because that's exactly what searchParams.get() returns.
export function parsePage(value: string | null): number {
    const n = Number(value);
    return Number.isInteger(n) && n >= 1 ? n : 1;
}

const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;
export const parseDay = (value: string | null): string => (value && DAY_RE.test(value) ? value : '');

// History state is untrusted input: read one string field, or nothing
export function readStateString(state: unknown, key: string): string | undefined {
    if (typeof state !== 'object' || state === null || !(key in state)) return undefined;
    const value = (state as Record<string, unknown>)[key];
    return typeof value === 'string' ? value : undefined;
}