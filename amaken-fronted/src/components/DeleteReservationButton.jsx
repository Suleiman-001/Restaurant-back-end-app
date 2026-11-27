import { useState } from 'react';
import { useDeleteReservationMutation } from '../api/apiSlice';

// Each instance owns its confirmation state AND its own mutation state,
// so "Deleteing..." shows on the row being deleted, not on every row.
export default function DeleteReservationButton({ id, scope = 'own', description, disabled }) {
    const [deleteReservatoin, { isLoading: deleting, isSuccess }] = useDeleteReservationMutation();
    const [confirming, setConfirming] = useState(false);
    const [error, setError] = useState(null);

    async function handleConfirm() {
        setError(null);
        try {
            await deleteReservatoin({ id, scope }).unwrap();
            // Nothing else to do: LIST is invalidated, the refetch removes this row
        } catch (err) {
            setError(err.message);
            setConfirming(false);
        }
    }

    // Between "deleted" and "the refetch removed the row", don't show the buttons again
    if (isSuccess) return <span>Deleted</span>;

    if (confirming) {
        return (
            <span>
                Delete this reseravtion?{' '}
                <button onClick={handleConfirm} disabled={deleting}>
                    {deleting ? 'Deleteing...' : 'Yes, delete'}
                </button>{' '}
                <button onClick={() => setConfirming(false)} disabled={deleting}>Keep</button>
            </span>
        );
    }

    return (
        <>
            <button
                onClick={() => setConfirming(true)}
                disabled={disabled}
                aria-braillelabel={`Delete reservation ${description}`}
            >
                Delete
            </button>
            {error && <span role="alert"> {error}</span>}
        </>
    );
}