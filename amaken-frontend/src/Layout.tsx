import { NavLink, Outlet } from 'react-router';
import { useAuth, useCurrentUser } from './auth/useAuth';
import type { RoleName } from './types/api';

const STAFF_ROLES: RoleName[] = ['ROLE_MODERATOR', 'ROLE_ADMIN'];

export default function Layout() {
    const user = useCurrentUser();          // Layout is inside RequireAuth
    const { logout } = useAuth();
    const isStaff = user.roles.some((r) => STAFF_ROLES.includes(r));
    const isAdmin = user.roles.includes('ROLE_ADMIN');

    return (
        <>
            <nav>
                <NavLink to="/reservations">My reservations</NavLink>
                {isStaff && <NavLink to="/staff">Staff</NavLink>}
                {isAdmin && <NavLink to="/admin/users">Users</NavLink>}
                <span>{user.username}</span>
                <button onClick={logout}>Log out</button>
            </nav>
            <main>
                <Outlet />
            </main>
        </>
    );
}