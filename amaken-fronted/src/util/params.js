// URL values ara user input validate, and fall back to something sage
export function parsePage(value) {
    const n = Number(value);
    return Number.isInteger(n) && n >= 1 ? n : 1;
}

const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;
export const parseDay = (value) => (value && DAY_RE.test(value) ? value : '');