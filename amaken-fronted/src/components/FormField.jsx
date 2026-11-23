// Label + input + error message, wired together for accessibility.
// Defined at module level: one stable component type, so inputs never lose focus.
export default function FormField({ name, label, error, ...inputProps }) {
    const errorId = `${name}-error`;
    return (
        <div>
            <label htmlFor={name}>{label}</label>
            <input
                id={name}
                name={name}
                aria-invalid={error ? 'true' : undefined}
                aria-describedby={error ? errorId : undefined}
                {...inputProps}
            />
            {error && <p id={errorId} className="field-error">{error}</p>}
        </div>
    );
}