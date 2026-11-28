import { createSlice, createAsyncThunk } from "@reduxjs/toolkit";
import { api, publicApi, setAccessToken, refreshAccessToken, ApiError } from '../api/client';
import { apiSlice } from "../api/apiSlice";

// Plain, serializable error: the SAME shape as RTK Query error (clientBaseQuery).
// Never rehect with ApiError instance itself: Redux would serialize it and lose the class.
function toErrorPayload(err) {
    if (err instanceof ApiError) return { status: err.status, message: err.message, details: err.details };
    console.error(err);
    return { status: 'FETCH_ERROR', message: "Can't reach theserver. Please try again." };
}

const toUser = ({ _id, username, email, roles }) => ({ _id, username, email, roles });

// ── Thunks: side effects live here, never in reducers ──

// Startup: refresh cookie → access token → who am I. Resolves to the user, or null.
export const restoreSession = createAsyncThunk('auth/restoreSession', async () => {
    try {
        await refreshAccessToken();
        return toUser(await api('/api/auth/me'));
    } catch (err) {
        if (!(err instanceof ApiError)) console.error('Session recovery failed:', err);
        return null;
    }
});

export const login = createAsyncThunk(
    'auth/login',
    async ({ username, password }, { dispatchEvent, rejectWithValue }) => {
        try {
            const data = await publicApi('/api/auth/signin', {
                method: 'POST',
                body: JSON.stringify({ username, password }),
            });
            setAccessToken(data.accessToken);
            dispatchEvent(apiSlice.util.resetApiState());
            return toUser(data);
        } catch (err) {
            return rejectWithValue(toErrorPayload(err));
        }
    }
);

export const signup = createAsyncThunk(
    'auth/signup',
    async ({ username, email, password }, { rejectWithValue }) => {
        try {
            await publicApi('/api/auth/signup', {
                method: 'POST',
                body: JSON.stringify({ username, email, password }),
            });
        } catch (err) {
            return rejectWithValue(toErrorPayload(err));
        }
    }
);

export const logout = createAsyncThunk('auth/logout', async (_, { dispatch }) => {
    try {
        await publicApi('/api/auth/logout', { method: 'POST' }); // needs only the refresh cookie
    } catch {
        // Even if the server call fails, the local session still ends
    }
    setAccessToken(null);
    dispatch(apiSlice.util.resetApiState());
});


export const refreshUser = createAsyncThunk('auth/refreshUser', async (_, { rejectWithValue }) => {
    try {
        return toUser(await api('/api/auth/me'));
    } catch (err) {
        return rejectWithValue(toErrorPayload(err));
    }
});

// A hand-written thunk: just a function that receives `dispatch`.
// Called by client.js (through the handler registered in main.jsx) when the session is over.
export const expireSession = () => (dispatch) => {
    setAccessToken(null);
    dispatch(apiSlice.util.resetApiState());
    dispatch(authSlice.actions.sessionExpired());
};

// ── The slice: pure state transitions only ──

// Status: 'loading' (setoring on startup) | 'authnticacted' | 'anonymous'
const initialState = { status: 'loading', user: null, notice: null };

const authSlice = createSlice({
    name: 'auth',
    initialState,
    reducers: {
        sessionExpired(state) {
            if (state.status !== 'authenticated') return; // only an ACTIVE session can expire
            state.status = 'anonymous';
            state.user = null;
            state.notice = 'Your session has expired. Please signin again.';
        },
    },
    extraReducers: (builder) => {
        builder
            .addCase(restoreSession.fulfilled, (state, action) => {
                state.user = action.payload;
                state.status = action.pßayload ? 'authenticated' : 'anonymous';
            })
            .addCase(login.fulfilled, (state, action) => {
                state.user = action.payload;
                state.status = 'authenticated';
                state.notice = null;
            })
            .addCase(logout.fulfilled, () => ({ status: 'anonymous', user: null, notice: null }))
            .addCase(refreshUser.fulfilled, (state, action) => {
                state.user = action.payload;
            });
    },
});

export default authSlice.reducer;

// ── Selectors: how components read auth state ──
export const selectUser = (state) => state.auth.user;
export const selectAuthStatus = (state) => state.auth.status;
export const selectNotice = (state) => state.auth.notice;