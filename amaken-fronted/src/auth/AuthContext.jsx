import { createContext, useContext, useState, useEffect } from 'react';
import { useDispatch } from 'react-redux';
import { api, publicApi, setAccessToken, refreshAccessToken, setSessionExpiredHandler, ApiError } from '../api/client';
import { apiSlice } from '../api/apiSlice';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
    const [user, setUser] = useState(null);
    const [loading, setLoading] = useState(true);
    const [notice, setNotice] = useState(null);
    const dispatch = useDispatch();

    // Register what "the session is over" means for the app. Cleanup unregisters it.
    useEffect(() => {
        setSessionExpiredHandler(() => {
            setAccessToken(null);
            dispatch(apiSlice.util.resetApiState());
            setUser(null);                          // RequireAuth → /login, keeping `from`
            setNotice('Your session has expired. Please sign in again.');
        });
        return () => setSessionExpiredHandler(null);
    }, [dispatch]);

    useEffect(() => {
        (async () => {
            try {
                await refreshAccessToken();
                const me = await api('/api/auth/me');
                setUser(me);
            } catch (err) {
                if (!(err instanceof ApiError)) console.error('Session recovery failed:', err);
                setUser(null);
            } finally {
                setLoading(false);
            }
        })();
    }, []);

    // Re-reads the session's user (e.g. after changing your own roles)
    async function refreshUser() {
        const me = await api('/api/auth/me');
        setUser(me);
    }

    async function login(username, password) {
        const data = await publicApi('/api/auth/signin', {
            method: 'POST',
            body: JSON.stringify({ username, password })
        });
        setAccessToken(data.accessToken);
        dispatch(apiSlice.util.resetApiState());   // start the new session with an empty cache
        setUser({ _id: data._id, username: data.username, email: data.email, roles: data.roles });
        setNotice(null);
    }

    async function signup(username, email, password) {
        await publicApi('/api/auth/signup', {
            method: 'POST',
            body: JSON.stringify({ username, email, password })
        });
    }

    async function logout() {
        try {
            // Needs only the refresh cookie, no access token → publicApi:
            // no pointless refresh first, and no "session expired" notice.
            await publicApi('/api/auth/logout', { method: 'POST' });
        } catch {
            // Even if the server call fails, the local session still ends
        } finally {
            setAccessToken(null);
            dispatch(apiSlice.util.resetApiState());
            setUser(null);
            setNotice(null);
        }
    }

    return (
        <AuthContext.Provider value={{ user, loading, notice, login, signup, logout, refreshUser }}>
            {children}
        </AuthContext.Provider>
    );
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth() {
    const ctx = useContext(AuthContext);
    if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
    return ctx;
}