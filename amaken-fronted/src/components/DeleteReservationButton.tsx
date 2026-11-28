import { useState } from 'react';
import { useDeleteReservationMutation } from '../api/apiSlice';
import { errorMessage } from '../util/errors';
import type { Scope } from '../types/api';

interface DeleteReservationButtonProps {
    id: string;
    scope?: Scope;
    description: string;      // e.g. the formatted slot: becomes part of the accessible name
    disabled?: boolean;
}

// Each instance owns its confirmation state AND its own mutation state,
// so "Deleting…" shows on the row being deleted, not on every row.
export default function DeleteReservationButton({
    id, scope = 'own', description, disabled = false,
}: DeleteReservationButtonProps) {
    const [deleteReservation, { isLoading: deleting, isSuccess }] = useDeleteReservationMutation();
    const [confirming, setConfirming] = useState(false);
    const [error, setError] = useState<string | null>(null);

    async function handleConfirm() {
        setError(null);
        try {
            await deleteReservation({ id, scope }).unwrap();
            // Nothing else to do: LIST is invalidated, the refetch removes this row
        } catch (err) {
            setError(errorMessage(err));
            setConfirming(false);
        }
    }

    // Between "deleted" and "the refetch removed the row", don't show the buttons again
    if (isSuccess) return <span>Deleted</span>;

    if (confirming) {
        return (
            <span>
                Delete this reservation?{' '}
                <button onClick={handleConfirm} disabled={deleting}>
                    {deleting ? 'Deleting…' : 'Yes, delete'}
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
                aria-label={`Delete reservation ${description}`}
            >
                Delete
            </button>
            {error && <span role="alert"> {error}</span>}
        </>
    );
}