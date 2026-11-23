import { Navigate, Outlet, useLocation } from 'react-router';
import { useAuth } from '../auth/AuthContext';

// Logged-in users only. Remembers where they were heading.
export function RequireAuth() {
    const { user, loading } = useAuth();
    const location = useLocation();

    if (loading) return <p>Loading…</p>;                    // decision #1: wait for recovery
    if (!user) {
        return <Navigate to="/login" replace state={{ from: location }} />;  // #2 and #3
    }
    return <Outlet />;
}

// Must be nested INSIDE RequireAuth, so `user` is guaranteed here.
export function RequireRole({ roles }) {
    const { user } = useAuth();
    const allowed = user.roles.some(r => roles.includes(r));
    // A clear "no access" page instead of a silent redirect, so the user knows why.
    return allowed ? <Outlet /> : <p>You don't have access to this page.</p>;
}

// Logged-OUT users only: a logged-in user visiting /login goes back into the app.
export function GuestOnly() {
    const { user, loading } = useAuth();
    const location = useLocation();

    if (loading) return <p>Loading…</p>;
    if (user) {
        const from = location.state?.from;
        const target = from ? `${from.pathname}${from.search}` : '/reservations';
        return <Navigate to={target} replace />;
    }
    return <Outlet />;
}