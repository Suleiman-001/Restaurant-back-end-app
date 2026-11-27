import { useEffect, useState } from 'react';
import { Navigate, useSearchParams } from 'react-router';
import { useGetUsersQuery, useSetUserRolesMutation } from '../api/apiSlice';
import { useAuth } from '../auth/AuthContext';
import { useDebouncedValue } from '../hooks/useDebouncedValue';
import { parsePage } from '../util/params';
import Pagination from '../components/Pagination';

const LIMIT = 20;

export default function UsersPage() {
    // hooks first 
    const { user: me } = useAuth();
    const [searchParams, setSearchParams] = useSearchParams();
    const page = parsePage(searchParams.get('page'));
    const q = searchParams.get('q') ?? ''; // the URL is the source of truth

    const [search, setSearch] = useState(q);    // what's in the input right now
    const debounced = useDebouncedValue(search.trim(), 300);

    // Sync the (debounced) input to the URL: an external system → a legitimate effect.
    // `replace`: typing must not create one history entry per pause.
    // A new term drops `page`, so results start at page 1.
    useEffect(() => {
        if (debounced === q) return;
        setSearchParams(debounced ? { q: debounced } : {}, { replace: true });
    }, [debounced, q, setSearchParams]);

    const { data, error, isLoading, isFetching, refetch } =
        useGetUsersQuery({ page, limit: LIMIT, q });

    const goTo = (p) =>
        setSearchParams((prev) => {
            const next = new URLSearchParams(prev);
            next.set('page', String(p));
            return next;
        });

    if (data && !isFetching && data.data.length === 0 && page > 1) {
        const next = URLSearchParams(searchParams);
        next.set('page', String(Math.max(data.totalPages, 1)));
        return <Navigate to={`?${next}`} replace />;
    }

    return (
        <section>
            <h1>Users</h1>

            <label htmlFor="user-search">Search by username or email</label>{' '}
            <input
                type="search"
                id='user-search'
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                maxLength={50}
            />
            {search.trim() !== q && <span aria-live='polite'> Searching...</span>}
            {isLoading ? (
                <p>Loading users...</p>
            ) : error ? (
                <div role='alert'>
                    <p>{error.message}</p>
                    <button onClick={refetch}>Try again</button>
                </div>
            ) : data.total === 0 ? (
                <p>No users match "{q}".</p>
            ) : (
                <>
                    <table aria-busy={isFetching} style={{ opacity: isFetching ? 0.5 : 1 }}>
                        <caption>{data.total} {data.total === 1 ? 'user' : 'users'}</caption>
                        <thead>
                            <tr>
                                <th scope="col">Username</th>
                                <th scope="col">Email</th>
                                <th scope="col">Roles</th>
                                <th scope="col"><span className="visually-hidden">Actions</span></th>
                            </tr>
                        </thead>
                        <tbody>
                            {data.data.map((u) => (
                                // Key includes the roles: when the server's roles change,
                                // the row is recreated from fresh data.
                                <UserRow key={`${u._id}:${u.roles.join(',')}`} user={u} isSelf={u._id === me._id} />
                            ))}
                        </tbody>
                    </table>
                    <Pagination page={page} totalPages={data.totalPages} onChange={goTo} disabled={isFetching} />
                </>
            )}
        </section>
    );
}

// API input uses 'moderator'; API output uses 'ROLE_MODERATOR'
const EDITABLE = [
    { role: 'moderator', label: 'Moderator' },
    { role: 'admin', label: 'Admin' },
];
const hasRole = (user, role) => user.roles.includes(`ROLE_${role.toUpperCase()}`);

function UserRow({ user, isSelf }) {
    const { refreshUser } = useAuth();
    const [setUserRoles, { isLoading: saving }] = useSetUserRolesMutation();

    // The key guarantees `user` is fixed for this row's lifetime, so deriving is safe
    const initial = Object.fromEntries(EDITABLE.map(({ role }) => [role, hasRole(user, role)]));
    const [checked, setChecked] = useState(initial);
    const [confirming, setConfirming] = useState(false);
    const [error, setError] = useState(null);

    const dirty = EDITABLE.some(({ role }) => checked[role] !== initial[role]);
    const losingOwnAdmin = isSelf && initial.admin && !checked.admin;

    async function save() {
        setError(null);
        try {
            const roles = EDITABLE.filter(({ role }) => checked[role]).map(({ role }) => role);
            await setUserRoles({ id: user._id, roles }).unwrap();
            // Your own roles changed → refresh your session's copy, so the guards react now
            if (isSelf) await refreshUser().catch(() => { });
        } catch (err) {
            setError(err.message);          // e.g. 409 "Cannot remove the last admin"
            setConfirming(false);
        }
    }
    return (
        <tr>
            <td>{user.username}{isSelf && ' (you)'}</td>
            <td>{user.email}</td>
            <td>
                {/* Every account is always a user: shown, but not editable */}
                <label><input type="checkbox" checked disabled /> User</label>{' '}
                {EDITABLE.map(({ role, label }) => (
                    <label key={role}>
                        <input
                            type="checkbox"
                            checked={checked[role]}
                            onChange={(e) => setChecked((c) => ({ ...c, [role]: e.target.checked }))}
                            disabled={saving || confirming}
                            aria-label={`${label} role for ${user.username}`}
                        />{' '}
                        {label}
                    </label>
                ))}
            </td>
            <td>
                {confirming ? (
                    <span role="alert">
                        This removes your own admin access.{' '}
                        <button onClick={save} disabled={saving}>{saving ? 'Saving…' : 'Yes, remove'}</button>{' '}
                        <button onClick={() => setConfirming(false)} disabled={saving}>Cancel</button>
                    </span>
                ) : (
                    <button
                        onClick={() => (losingOwnAdmin ? setConfirming(true) : save())}
                        disabled={!dirty || saving}
                    >
                        {saving ? 'Saving…' : 'Save'}
                    </button>
                )}
                {error && <p role="alert">{error}</p>}
            </td>
        </tr>
    );
}