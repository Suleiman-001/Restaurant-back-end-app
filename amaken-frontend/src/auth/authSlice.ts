import { createAsyncThunk, createSlice, type Dispatch } from '@reduxjs/toolkit';
import { api, publicApi, setAccessToken, refreshAccessToken, ApiError } from '../api/client';
import { apiSlice } from '../api/apiSlice';
import type { ApiErrorPayload, PublicUser } from '../types/api';
import type { RootState } from '../app/store';

// Every thunk here rejects with the app's one error shape
const createAuthThunk = createAsyncThunk.withTypes<{ rejectValue: ApiErrorPayload }>();

// `err` is unknown: anything can be thrown. Check, then build the plain payload.
function toErrorPayload(err: unknown): ApiErrorPayload {
    if (err instanceof ApiError) return { status: err.status, message: err.message, details: err.details };
    console.error(err);
    return { status: 'FETCH_ERROR', message: "Can't reach the server. Please try again." };
}

// Keep only the public fields (signin's response also carries accessToken)
const toUser = ({ _id, username, email, roles }: PublicUser): PublicUser => ({ _id, username, email, roles });

// ── Thunks: side effects live here, never in reducers ──

export const restoreSession = createAuthThunk('auth/restoreSession', async (): Promise<PublicUser | null> => {
    try {
        await refreshAccessToken();      // direct on purpose: no "session expired" for new visitors
        return toUser(await api<PublicUser>('/api/auth/me'));
    } catch (err) {
        if (!(err instanceof ApiError)) console.error('Session recovery failed:', err);
        return null;
    }
});

export const login = createAuthThunk(
    'auth/login',
    async ({ username, password }: { username: string; password: string }, { dispatch, rejectWithValue }) => {
        try {
            const data = await publicApi<PublicUser & { accessToken: string }>('/api/auth/signin', {
                method: 'POST',
                body: JSON.stringify({ username, password }),
            });
            setAccessToken(data.accessToken);           // the credential stays in client.ts…
            dispatch(apiSlice.util.resetApiState());    // …the new session starts with an empty cache
            return toUser(data);                         // …and only the user enters the store
        } catch (err) {
            return rejectWithValue(toErrorPayload(err));
        }
    }
);

export const signup = createAuthThunk(
    'auth/signup',
    async (
        { username, email, password }: { username: string; email: string; password: string },
        { rejectWithValue }
    ) => {
        try {
            await publicApi<{ message: string }>('/api/auth/signup', {
                method: 'POST',
                body: JSON.stringify({ username, email, password }),
            });
        } catch (err) {
            return rejectWithValue(toErrorPayload(err));
        }
    }
);

// `_arg: void` → callers write dispatch(logout()) with no argument
export const logout = createAuthThunk('auth/logout', async (_arg: void, { dispatch }) => {
    try {
        await publicApi<null>('/api/auth/logout', { method: 'POST' });   // needs only the refresh cookie
    } catch {
        // Even if the server call fails, the local session still ends
    }
    setAccessToken(null);
    dispatch(apiSlice.util.resetApiState());
});

export const refreshUser = createAuthThunk('auth/refreshUser', async (_arg: void, { rejectWithValue }) => {
    try {
        return toUser(await api<PublicUser>('/api/auth/me'));
    } catch (err) {
        return rejectWithValue(toErrorPayload(err));
    }
});

// A hand-written thunk: a function that receives `dispatch`.
// Called through the handler registered in main when the session is over.
export const expireSession = () => (dispatch: Dispatch) => {
    setAccessToken(null);
    dispatch(apiSlice.util.resetApiState());
    dispatch(authSlice.actions.sessionExpired());
};

// ── State: a discriminated union, so impossible combinations don't compile ──
type AuthState =
    | { status: 'loading'; user: null; notice: null }
    | { status: 'anonymous'; user: null; notice: string | null }
    | { status: 'authenticated'; user: PublicUser; notice: null };

// `satisfies` checks the value against AuthState; `as AuthState` keeps the WHOLE union
// as the slice's state type (otherwise TS narrows it to just the 'loading' variant).
const initialState = { status: 'loading', user: null, notice: null } satisfies AuthState as AuthState;

const ANONYMOUS: AuthState = { status: 'anonymous', user: null, notice: null };

const authSlice = createSlice({
    name: 'auth',
    initialState,
    reducers: {
        sessionExpired(state) {
            if (state.status !== 'authenticated') return;   // only an ACTIVE session can expire
            return { status: 'anonymous', user: null, notice: 'Your session has expired. Please sign in again.' };
        },
    },
    extraReducers: (builder) => {
        builder
            .addCase(restoreSession.fulfilled, (_state, action) =>
                action.payload ? { status: 'authenticated', user: action.payload, notice: null } : ANONYMOUS
            )
            .addCase(login.fulfilled, (_state, action) => ({
                status: 'authenticated',
                user: action.payload,
                notice: null,
            }))
            .addCase(logout.fulfilled, () => ANONYMOUS)
            .addCase(refreshUser.fulfilled, (state, action) => {
                // Narrowing on the discriminant: inside this `if`, TS knows `user` exists
                if (state.status === 'authenticated') state.user = action.payload;
            });
    },
});

export default authSlice.reducer;

// ── Selectors ──
export const selectUser = (state: RootState) => state.auth.user;
export const selectAuthStatus = (state: RootState) => state.auth.status;
export const selectNotice = (state: RootState) => state.auth.notice;