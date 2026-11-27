import { NavLink, Outlet } from 'react-router';
import { useAuth } from './auth/AuthContext';

const STAFF_ROLES = ['ROLE_MODERATOR', 'ROLE_ADMIN'];

export default function Layout() {
    const { user, logout } = useAuth();
    const isStaff = user.roles.some(r => STAFF_ROLES.includes(r));
    const isAdmin = user.roles.includes('ROLE_ADMIN');


    return (
        <>
            <nav>
                <NavLink to="/reservations">My reservations</NavLink>
                {isStaff && <NavLink to="/staff">Staff</NavLink>}
                {isAdmin && <NavLink to="/admin/users">Users</NavLink>}
                <span>{user.username}</span>
                {/* logout() clears local state in its `finally` even if the request fails,
            so there's nothing left to handle: we only stop the unhandled rejection. */}
                <button onClick={() => logout().catch(() => { })}>Log out</button>
            </nav>
            <main>
                <Outlet />
            </main>
        </>
    );
}