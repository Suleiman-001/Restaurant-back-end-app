const API_URL = import.meta.env.VITE_API_URL;

// Lives only in memory: a page reload clears it on purpose (see refreshAccessToken,
// which recovers it from the refresh cookie on startup).
let accessToken = null;

// Guards against two refreshes firing at once (e.g. two components mounting
// together). Everyone awaiting a refresh shares this one in-flight promise.
let refreshing = null;

// Set by AuthProvider. client.js only knows "someone wants to be told";
// it doesn't know (or import) React.
let onSessionExpired = null;
export function setSessionExpiredHandler(fn) {
    onSessionExpired = fn;
}

// Refresh, and if the SERVER says the refresh token is no good (401), the session is
// definitively over → notify. Anything else (offline, 429, 500) is not a reason to log out.
async function refreshOrExpire() {
    try {
        await refreshAccessToken();
    } catch (err) {
        if (err instanceof ApiError && err.status === 401) onSessionExpired?.();
        throw err;
    }
}

export function setAccessToken(token) {
    accessToken = token;
}

export function getAccessToken() {
    return accessToken;
}

// Reads the token's own "exp" claim so we can refresh BEFORE it expires,
// instead of always waiting for a 401. We only decode it here, we never
// trust it for anything security-relevant — the server verifies the
// signature on every request regardless.
function expiresSoon(token, marginSeconds = 30) {
    if (!token) return true;
    try {
        const payload = token.split('.')[1];
        const base64 = payload.replace(/-/g, '+').replace(/_/g, '/');
        const { exp } = JSON.parse(atob(base64));
        return exp * 1000 - Date.now() < marginSeconds * 1000;
    } catch {
        return true; // anything unreadable counts as "expired"
    }
}

// Calls the refresh endpoint. The browser attaches the httpOnly refresh
// cookie automatically — we never touch it from JS, which is the point.
export function refreshAccessToken() {
    refreshing ??= fetch(`${API_URL}/api/auth/refresh`, {
        method: 'POST',
        credentials: 'include'
    })
        .then(async (res) => {
            if (!res.ok) throw new ApiError(res.status, 'Session expired');
            const data = await res.json();
            setAccessToken(data.accessToken);
            return data.accessToken;
        })
        .finally(() => {
            refreshing = null;
        });

    return refreshing;
}

export class ApiError extends Error {
    constructor(status, message, details) {
        super(message);
        this.status = status;
        this.details = details; // the {message, errors} body your backend sends (Problem 5/10)
    }
}

async function parseErrorBody(res) {
    const body = await res.json().catch(() => ({}));
    return new ApiError(res.status, body.message || 'Request failed', body.errors);
}

// For PUBLIC endpoints only: signin, signup. No token attached, no refresh
// attempted, because there's no session yet to refresh. `credentials: 'include'`
// is still needed on signin specifically, since that's the call that RECEIVES
// the refresh cookie for the first time.
export async function publicApi(path, options = {}) {
    const res = await fetch(`${API_URL}${path}`, {
        ...options,
        headers: { 'Content-Type': 'application/json', ...options.headers },
        credentials: 'include'
    });

    if (!res.ok) throw await parseErrorBody(res);
    if (res.status === 204) return null;
    return res.json();
}

// The function every AUTHENTICATED call uses, e.g. api('/api/reservation').
export async function api(path, options = {}) {
    if (expiresSoon(accessToken)) {
        await refreshOrExpire(); // throws ApiError -> caller's catch shows the login page
    }

    const request = () =>
        fetch(`${API_URL}${path}`, {
            ...options,
            headers: {
                'Content-Type': 'application/json',
                ...options.headers,
                'x-access-token': accessToken
            },
            credentials: 'include'
        });

    let res = await request();

    // Covers cases expiresSoon's local clock check can miss: tokenVersion bumped
    // server-side (logoutAll, Problem 14), clock drift, a revoked session.
    if (res.status === 401) {
        await refreshOrExpire();
        res = await request(); // retry exactly once, never loop
        if (res.status === 401) onSessionExpired?.(); // fresh token still rejected
    }

    if (!res.ok) throw await parseErrorBody(res);
    if (res.status === 204) return null; // logout endpoints return no body
    return res.json();
}