//import { useState } from 'react';
import { Link, Navigate, useSearchParams } from 'react-router';
import { useGetMyReservationsQuery } from '../api/apiSlice';
import { formatSlot } from '../util/format';
import DeleteReservationButton from '../components/DeleteReservationButton';

const LIMIT = 10;

// The URL is user input: anything that isn't a positive integer means page 1
function parsePage(value) {
    const n = Number(value);
    return Number.isInteger(n) && n >= 1 ? n : 1;
}

export default function ReservationsPage() {
    // ── All hooks first, before any early return ──
    const [searchParams, setSearchParams] = useSearchParams();
    const page = parsePage(searchParams.get('page'));
    const { data, error, isLoading, isFetching, refetch } =
        useGetMyReservationsQuery({ page, limit: LIMIT });

    if (isLoading) return <p>Loading reservations…</p>;
    if (error) {
        return (
            <div role="alert">
                <p>{error.message}</p>
                <button onClick={refetch}>Try again</button>
            </div>
        );
    }

    const { data: items, total, totalPages } = data;

    // Empty page beyond the end (last item deleted, or ?page=99): go to the last real page.
    // Wait until !isFetching so we judge the CURRENT page's data, not the previous one.
    if (!isFetching && items.length === 0 && page > 1) {
        return <Navigate to={`?page=${Math.max(totalPages, 1)}`} replace />;
    }

    const goTo = (p) => setSearchParams({ page: String(p) });

    return (
        <section>
            <h1>My reservations</h1>
            <Link to="/reservations/new">New reservation</Link>

            {total === 0 ? (
                <p>You have no reservations yet.</p>
            ) : (
                // While refetching, keep the current list visible but dimmed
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

            {totalPages > 1 && (
                <nav aria-label="Pagination">
                    <button onClick={() => goTo(page - 1)} disabled={page <= 1 || isFetching}>
                        Previous
                    </button>
                    <span> Page {page} of {totalPages} </span>
                    <button onClick={() => goTo(page + 1)} disabled={page >= totalPages || isFetching}>
                        Next
                    </button>
                </nav>
            )}
        </section>
    );
}