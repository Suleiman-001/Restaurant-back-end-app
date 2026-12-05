const API_URL = import.meta.env.VITE_API_URL ?? '';        // typed by vite-env.d.ts

// Lives only in memory: a page reload clears it on purpose (see refreshAccessToken,
// which recovers it from the refresh cookie on startup).
let accessToken: string | null = null;

// Shared in-flight refresh: concurrent callers await the SAME request,
// so the backend's reuse detection never sees two refreshes at once.
let refreshing: Promise<string> | null = null;

// Set at startup (main.jsx). client.ts only knows "someone wants to be told".
let onSessionExpired: (() => void) | null = null;
export function setSessionExpiredHandler(fn: (() => void) | null = null) {
    onSessionExpired = fn;
}


export function setAccessToken(token: string | null): void {
    accessToken = token;
}

export function getAccessToken(): string | null {
    return accessToken;
}
export class ApiError extends Error {
    readonly status: number;
    readonly details?: Record<string, string>

    constructor(status: number, message: string, details?: Record<string, string>) {
        super(message);
        this.name = 'ApiError';
        this.status = status;
        this.details = details;
    }
}


function expiresSoon(token: string | null, marginSeconds = 30): boolean {
    if (!token) return true;
    try {
        const payload = token.split('.')[1];
        if (!payload) return true;               // noUncheckedIndexedAccess made us check this
        const base64 = payload.replace(/-/g, '+').replace(/_/g, '/');
        // JSON.parse returns `any`: treat it as unknown and CHECK before trusting it
        const { exp } = JSON.parse(atob(base64)) as { exp?: unknown };
        return typeof exp !== 'number' || exp * 1000 - Date.now() < marginSeconds * 1000;
    } catch {
        return true; // anything unreadable counts as "expired"
    }
}


export function refreshAccessToken(): Promise<string> {
    refreshing ??= fetch(`${API_URL}/api/auth/refresh`, {
        method: 'POST',
        credentials: 'include'
    })
        .then(async (res) => {
            if (!res.ok) throw new ApiError(res.status, 'Session expired');
            const data = (await res.json()) as { accessToken: string };
            setAccessToken(data.accessToken);
            return data.accessToken;
        })
        .finally(() => {
            refreshing = null;
        });
    return refreshing;
}

// 401 from /refresh = the session is definitively over → notify.
// Anything else (offline, 429, 500) is not a reason to log out.
async function refreshOrExpire(): Promise<void> {
    try {
        await refreshAccessToken();
    } catch (err) {
        if (err instanceof ApiError && err.status === 401) onSessionExpired?.();
        throw err;
    }
}


async function parseErrorBody(res: Response): Promise<ApiError> {
    const body = (await res.json().catch(() => ({}))) as {
        message?: string;
        errors?: Record<string, string>
    };
    return new ApiError(res.status, body.message || 'Request failed', body.errors);
}

// RequestInit['headers'] can be a plain object, an array of pairs, OR a Headers
// instance. Spreading a Headers instance with {...} silently loses every entry.
// The types revealed this; new Headers() handles all three forms.
function buildHeaders(init: HeadersInit | undefined, token: string | null): Headers {
    const headers = new Headers(init);
    if (!headers.has('Content-Type')) headers.set('Content-Type', 'application/json');
    if (token) headers.set('x-access-token', token);    // never send the string "null"
    return headers;
}

// PUBLIC endpoints: signin, signup, logout. No token, no refresh.
// `T` is the caller's statement of what the server returns (use `null` for 204s).
export async function publicApi<T>(path: string, options: RequestInit = {}): Promise<T> {
    const res = await fetch(`${API_URL}${path}`, {
        ...options,
        headers: buildHeaders(options.headers, null),
        credentials: 'include'
    });
    if (!res.ok) throw await parseErrorBody(res);
    if (res.status === 204) return null as T;
    return (res.json()) as T;
}

// AUTHENTICATED endpoints.
export async function api<T>(path: string, options: RequestInit = {}): Promise<T> {
    if (expiresSoon(accessToken)) {
        await refreshOrExpire();    // proactive: token expired while the app sat idle
    }

    const request = () =>
        fetch(`${API_URL}${path}`, {
            ...options,
            headers: buildHeaders(options.headers, accessToken),
            credentials: 'include',
        });

    let res = await request();

    // Reactive: covers what the local clock check can't see (tokenVersion bump,
    // clock drift, a revoked session).
    if (res.status === 401) {
        await refreshOrExpire();
        res = await request();                           // retry exactly once, never loop
        if (res.status === 401) onSessionExpired?.();    // fresh token still rejected
    }

    if (!res.ok) throw await parseErrorBody(res);
    if (res.status === 204) return null as T;
    return (await res.json()) as T;
}