export default function Pagination({ page, totalPages, onChange, disabled }) {
    if (totalPages <= 1) return null;
    return (
        <nav aria-label="Pagination">
            <button onClick={() => onChange(page - 1)} disabled={page <= 1 || disabled}>
                Previous
            </button>
            <span> Page {page} of {totalPages} </span>
            <button onClick={() => onChange(page + 1)} disabled={page >= totalPages || disabled}>
                Next
            </button>
        </nav>
    )
}