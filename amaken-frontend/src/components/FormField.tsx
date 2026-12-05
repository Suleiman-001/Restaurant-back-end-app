import type { ComponentProps } from 'react';

// Our three props + every prop a real <input> accepts (except the two we control).
// Callers get autocomplete, and misspelled attributes are compile errors.
type FormFieldProps = {
    name: string;
    label: string;
    error?: string;
} & Omit<ComponentProps<'input'>, 'name' | 'id'>;

// Defined at module level: one stable component type, so inputs never lose focus.
export default function FormField({ name, label, error, ...inputProps }: FormFieldProps) {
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