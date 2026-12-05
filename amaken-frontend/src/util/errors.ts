import type { ApiErrorPayload } from '../types/api';

// Type guard: a REAL runtime check, after which TS treats `err` as ApiErrorPayload.
// (Unlike `as`, which only asks TS to trust you.)
export function isApiErrorPayload(err: unknown): err is ApiErrorPayload {
    return (
        typeof err === 'object' &&
        err !== null &&
        'status' in err &&
        'message' in err &&
        typeof err.message === 'string'
    );
}

// For catch blocks: `err` is unknown, so always go through this
export const errorMessage = (err: unknown): string =>
    isApiErrorPayload(err) ? err.message : 'Something went wrong. Please try again.';