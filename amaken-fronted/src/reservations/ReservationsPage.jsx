import { Link, useSearchParams } from 'react-router';
import { useGetMyReservationsQuery } from '../api/apiSlice';
import { formatSlot } from '../util/format';

const LIMIT = 10;

// The URL is user input: anything that isn't a positive3 integert means  page 1.
function parsePage(value) {
    const n = Number(value);
    return Number.isInteger(n) && n >= 1 ? n : 1;
}

export default function ReservationsPage() {
    const [searchParams, setSearchParams] = useSearchParams();
    const page = parsePage(searchParams.get('page'));

    const { data, error, isLoading, isFetching, refetch } =
        useGetMyReservationsQuery({ page, limit: LIMIT });

    if (isLoading) return <p>Loading reservations...</p>;
    if (error) {
        return (
            <div role='alert'>
                <p>{error.message}</p>
                <button onClick={refetch}>Try again</button>
            </div>
        );
    }

    const { data: items, total, totalPages } = data;
    const goTo = (p) => setSearchParams({ page: String(p) });

    return (
        <section>
            <h1>My reservations</h1>
            {total === 0 ? (
                <p>You have no reservations yet.</p>
            ) : items.length === 0 ? (
                <p>This page is empty. <Link to='?page=1'>Back to page 1</Link></p>
            ) : (
                // While the next page loads, keeps the current one visible but demmed 
                <ul aria-busy={isFetching} style={{ opacity: isFetching ? 0.5 : 1 }}>
                    {items.map((r) => (
                        <li key={r._id}>
                            <strong>{formatSlot(r.date)}</strong>
                            {' . '}{r.people} {r.people === 1 ? 'guest' : 'guests'}
                            {' . '}{r.name}
                            {r.event && ` . ${r.event}`}
                        </li>
                    ))}
                </ul>
            )}

            {totalPages > 1 && (
                <nav aria-label='Pagination'>
                    <button onClick={() => goTo(page - 1)} disabled={page <= 1 || isFetching}>
                        Previous
                    </button>
                    <span> Page {page} of {totalPages}</span>
                    <button onClick={() => goTo(page + 1)} disabled={page >= totalPages || isFetching}>
                        Next
                    </button>
                </nav>
            )}
        </section>
    );
}