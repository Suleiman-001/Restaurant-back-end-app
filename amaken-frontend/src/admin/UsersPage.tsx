import { useEffect, useState } from 'react';
import { Navigate, useSearchParams } from 'react-router';
import { useGetUsersQuery, useSetUserRolesMutation } from '../api/apiSlice';
import { useAuth, useCurrentUser } from '../auth/useAuth';
import { useDebouncedValue } from '../hooks/useDebouncedValue';
import { parsePage } from '../util/params';
import { errorMessage } from '../util/errors';
import Pagination from '../components/Pagination';
import type { AssignableRole, PublicUser, RoleName } from '../types/api';

const LIMIT = 20;

export default function UsersPage() {
    // ── hooks first ──
    const me = useCurrentUser();
    const [searchParams, setSearchParams] = useSearchParams();
    const page = parsePage(searchParams.get('page'));
    const q = searchParams.get('q') ?? '';             // the URL is the source of truth

    const [search, setSearch] = useState(q);           // what's in the input right now
    const debounced = useDebouncedValue(search.trim(), 300);

    // Sync the debounced input to the URL (an external system → a legitimate effect).
    // `replace`: typing must not create one history entry per pause. New term → page 1.
    useEffect(() => {
        if (debounced === q) return;
        setSearchParams(debounced ? { q: debounced } : {}, { replace: true });
    }, [debounced, q, setSearchParams]);

    const { data, error, isLoading, isFetching, refetch } = useGetUsersQuery({ page, limit: LIMIT, q });

    const goTo = (p: number) =>
        setSearchParams((prev) => {
            const next = new URLSearchParams(prev);
            next.set('page', String(p));
            return next;
        });

    if (data && !isFetching && data.data.length === 0 && page > 1) {
        const next = new URLSearchParams(searchParams);      // `new` was missing: a runtime crash, now a compile error
        next.set('page', String(Math.max(data.totalPages, 1)));
        return <Navigate to={`?${next}`} replace />;
    }

    return (
        <section>
            <h1>Users</h1>

            <label htmlFor="user-search">Search by username or email</label>{' '}
            <input
                id="user-search"
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                maxLength={50}
            />
            {search.trim() !== q && <span aria-live="polite"> Searching…</span>}

            {isLoading ? (
                <p>Loading users…</p>
            ) : error || !data ? (
                <div role="alert">
                    <p>{errorMessage(error)}</p>
                    <button onClick={refetch}>Try again</button>
                </div>
            ) : data.total === 0 ? (
                <p>No users match “{q}”.</p>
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
                                // Key includes the roles: when the server's roles change, the row is recreated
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

// `user` is always included server-side, so only these two are editable
type EditableRole = Exclude<AssignableRole, 'user'>;

const EDITABLE: { role: EditableRole; label: string }[] = [
    { role: 'moderator', label: 'Moderator' },
    { role: 'admin', label: 'Admin' },
];

// API input says 'moderator', API output says 'ROLE_MODERATOR'. A table TS can check,
// instead of `ROLE_${role.toUpperCase()}`, which is just `string` to the compiler.
const ROLE_NAME: Record<EditableRole, RoleName> = {
    moderator: 'ROLE_MODERATOR',
    admin: 'ROLE_ADMIN',
};

interface UserRowProps {
    user: PublicUser;
    isSelf: boolean;
}

function UserRow({ user, isSelf }: UserRowProps) {
    const { refreshUser } = useAuth();
    const [setUserRoles, { isLoading: saving }] = useSetUserRolesMutation();

    // The key guarantees `user` is fixed for this row's lifetime, so deriving is safe
    const initial: Record<EditableRole, boolean> = {
        moderator: user.roles.includes(ROLE_NAME.moderator),
        admin: user.roles.includes(ROLE_NAME.admin),
    };
    const [checked, setChecked] = useState(initial);
    const [confirming, setConfirming] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const dirty = EDITABLE.some(({ role }) => checked[role] !== initial[role]);
    const losingOwnAdmin = isSelf && initial.admin && !checked.admin;

    async function save() {
        setError(null);
        try {
            const roles: AssignableRole[] = EDITABLE.filter(({ role }) => checked[role]).map(({ role }) => role);
            await setUserRoles({ id: user._id, roles }).unwrap();
            // Your own roles changed → refresh your session's copy, so the guards react now
            if (isSelf) await refreshUser().catch(() => { });
        } catch (err) {
            setError(errorMessage(err));          // e.g. 409 "Cannot remove the last admin"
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
                    <button onClick={() => (losingOwnAdmin ? setConfirming(true) : save())} disabled={!dirty || saving}>
                        {saving ? 'Saving…' : 'Save'}
                    </button>
                )}
                {error && <p role="alert">{error}</p>}
            </td>
        </tr>
    );
}