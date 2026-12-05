import { Navigate, Outlet, useLocation } from 'react-router';
import { useAuth } from '../auth/useAuth';
import type { RoleName } from '../types/api';

// Logged-in users only. Remembers where they were heading.
export function RequireAuth() {
    const { user, loading } = useAuth();
    const location = useLocation();

    if (loading) return <p>Loading…</p>;
    if (!user) return <Navigate to="/login" replace state={{ from: location }} />;
    return <Outlet />;
}

// Must be nested INSIDE RequireAuth.
export function RequireRole({ roles }: { roles: RoleName[] }) {
    const { user } = useAuth();
    // `user` is PublicUser | null: TS won't let us read user.roles without this check.
    // Programming error, not a runtime state, so fail loudly.
    if (!user) throw new Error('<RequireRole> must be nested inside <RequireAuth>');
    const allowed = user.roles.some((r) => roles.includes(r));
    return allowed ? <Outlet /> : <p>You don't have access to this page.</p>;
}

// History state can hold anything (an older app version's state, other code,
// nothing at all): check its shape before trusting it.
function hasFrom(state: unknown): state is { from: { pathname: string; search: string } } {
    if (typeof state !== 'object' || state === null || !('from' in state)) return false;
    const from = state.from;
    return (
        typeof from === 'object' && from !== null &&
        'pathname' in from && typeof from.pathname === 'string' &&
        'search' in from && typeof from.search === 'string'
    );
}

// Logged-OUT users only: a logged-in user visiting /login goes back into the app.
export function GuestOnly() {
    const { user, loading } = useAuth();
    const location = useLocation();

    if (loading) return <p>Loading…</p>;
    if (user) {
        const state: unknown = location.state;
        const target = hasFrom(state) ? `${state.from.pathname}${state.from.search}` : '/reservations';
        return <Navigate to={target} replace />;
    }
    return <Outlet />;
}