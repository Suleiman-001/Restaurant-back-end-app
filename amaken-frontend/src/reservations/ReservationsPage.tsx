import { Link, Navigate, useSearchParams } from 'react-router';
import { useGetMyReservationsQuery } from '../api/apiSlice';
import { formatSlot } from '../util/format';
import { parsePage } from '../util/params';
import { errorMessage } from '../util/errors';
import Pagination from '../components/Pagination';
import DeleteReservationButton from '../components/DeleteReservationButton';

const LIMIT = 10;

export default function ReservationsPage() {
    // ── All hooks first, before any early return ──
    const [searchParams, setSearchParams] = useSearchParams();
    const page = parsePage(searchParams.get('page'));
    const { data, error, isLoading, isFetching, refetch } = useGetMyReservationsQuery({ page, limit: LIMIT });

    if (isLoading) return <p>Loading reservations…</p>;
    // `data` is typed T | undefined even after loading: check it rather than assume
    if (error || !data) {
        return (
            <div role="alert">
                <p>{errorMessage(error)}</p>
                <button onClick={refetch}>Try again</button>
            </div>
        );
    }

    const { data: items, total, totalPages } = data;

    // Empty page beyond the end (last item deleted, or ?page=99): go to the last real page
    if (!isFetching && items.length === 0 && page > 1) {
        return <Navigate to={`?page=${Math.max(totalPages, 1)}`} replace />;
    }

    const goTo = (p: number) => setSearchParams({ page: String(p) });

    return (
        <section>
            <h1>My reservations</h1>
            <Link to="/reservations/new">New reservation</Link>

            {total === 0 ? (
                <p>You have no reservations yet.</p>
            ) : (
                <ul aria-busy={isFetching} style={{ opacity: isFetching ? 0.5 : 1 }}>
                    {items.map((r) => (
                        <li key={r._id}>
                            <strong>{formatSlot(r.date)}</strong>
                            {' · '}{r.people} {r.people === 1 ? 'guest' : 'guests'}
                            {' · '}{r.name}
                            {r.event && ` · ${r.event}`}{' '}
                            <Link to={`/reservations/${r._id}/edit`}>Edit</Link>{' '}
                            <DeleteReservationButton id={r._id} description={formatSlot(r.date)} disabled={isFetching} />
                        </li>
                    ))}
                </ul>
            )}

            <Pagination page={page} totalPages={totalPages} onChange={goTo} disabled={isFetching} />
        </section>
    );
}