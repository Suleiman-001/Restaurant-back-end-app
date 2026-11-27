import { useState } from 'react';
import { Link, useLocation, Navigate, useSearchParams } from 'react-router';
import { useGetStaffReservationQuery } from '../api/apiSlice';
import { formatSlot, todayInRestaurant } from '../util/format';
import { parseDay, parsePage } from '../util/params';
import { useAuth } from '../auth/AuthContext';
import FormField from '../components/FormField';
import Pagination from '../components/Pagination';
import DeleteReservationButton from '../components/DeleteReservationButton';

const LIMIT = 20;

export default function StaffPage() {
    // ── hooks first ──
    const { user } = useAuth();
    const isAdmin = user.roles.includes('ROLE_ADMIN');
    const [searchParams, setSearchParams] = useSearchParams();
    const page = parsePage(searchParams.get('page'));
    // Absent `from` → default "upcoming" (today). Present but empty → no lower bound.
    const from = searchParams.has('from') ? parseDay(searchParams.get('from')) : todayInRestaurant();
    const to = parseDay(searchParams.get('to'));

    const { data, error, isLoading, isFetching, refetch } =
        useGetStaffReservationQuery({ page, limit: LIMIT, from, to });

    // Filters changed → start again at page 1 (by not setting `page`)
    const applyFilters = (next) => setSearchParams({ from: next.from, to: next.to });

    // Page changed → keep the current filters
    const goTo = (p) =>
        setSearchParams((prev) => {
            const next = new URLSearchParams(prev);
            next.set('page', String(p));
            return next;
        });

    // Past the last page: go to the last real page, keeping the filters
    if (data && !isFetching && data.data.length === 0 && page > 1) {
        const next = new URLSearchParams(searchParams);
        next.set('page', String(Math.max(data.totalPages, 1)));
        return <Navigate to={`?${next}`} replace />;
    }

    return (
        <section>
            <h1>All reservations</h1>

            {/* key = the URL's filter: Back/Forward remounts the form with matching values */}
            <FilterForm key={`${from}|${to}`} from={from} to={to} onApply={applyFilters} />

            {isLoading ? (
                <p>Loading reservations…</p>
            ) : error ? (
                <div role="alert">
                    <p>{error.message}</p>
                    <button onClick={refetch}>Try again</button>
                </div>
            ) : (
                <>
                    <ResultsTable items={data.data} total={data.total} busy={isFetching} canManage={isAdmin} />
                    <Pagination page={page} totalPages={data.totalPages} onChange={goTo} disabled={isFetching} />
                </>
            )}
        </section>
    );
}

function FilterForm({ from, to, onApply }) {
    const [values, setValues] = useState({ from, to });   // what's typed, before Apply

    const handleChange = (e) => setValues((v) => ({ ...v, [e.target.name]: e.target.value }));

    return (
        <form onSubmit={(e) => { e.preventDefault(); onApply(values); }}>
            <FormField name="from" label="From" type="date" value={values.from} onChange={handleChange} />
            <FormField name="to" label="To (inclusive)" type="date" value={values.to}
                onChange={handleChange} min={values.from || undefined} />
            <button type="submit">Apply</button>{' '}
            <button type="button" onClick={() => onApply({ from: todayInRestaurant(), to: '' })}>
                Upcoming
            </button>{' '}
            <button type="button" onClick={() => onApply({ from: '', to: '' })}>
                All dates
            </button>
        </form>
    );
}

function ResultsTable({ items, total, busy, canManage }) {
    const location = useLocation();
    // Where the edit page should return to: this exact URL, filters and page included
    const back = location.pathname + location.search;
    if (total === 0) return <p>No reservations match these dates.</p>;

    return (
        <table aria-busy={busy} style={{ opacity: busy ? 0.5 : 1 }}>
            <caption>{total} {total === 1 ? 'reservation' : 'reservations'}</caption>
            <thead>
                <tr>
                    <th scope="col">When</th>
                    <th scope="col">Guests</th>
                    <th scope="col">Name</th>
                    <th scope="col">Contact</th>
                    <th scope="col">Booked by</th>
                    <th scope="col">Occasion</th>
                    {canManage && <th scope="col"><span className="visually-hidden">Actions</span></th>}
                </tr>
            </thead>
            <tbody>
                {items.map((r) => (
                    <tr key={r._id}>
                        <td>{formatSlot(r.date)}</td>
                        <td>{r.people}</td>
                        <td>{r.name}</td>
                        <td>{[r.phoneNumber, r.email].filter(Boolean).join(' · ') || '—'}</td>
                        {/* populate() gives null if the user document no longer exists */}
                        <td>{r.user ? `${r.user.username} (${r.user.email})` : '(deleted user)'}</td>
                        <td>{r.event || '—'}</td>

                        {canManage && (
                            <td>
                                <Link to={`/staff/reservations/${r._id}/edit`} state={{ back }}>Edit</Link>{' '}
                                <DeleteReservationButton id={r._id} scope="admin" description={formatSlot(r.date)} disabled={busy} />
                            </td>
                        )}

                    </tr>
                ))}
            </tbody>
        </table>
    );
}