import { useState, type ChangeEvent } from 'react';
import { isApiErrorPayload, errorMessage } from '../util/errors';

// T = the form's fields, e.g. { name: string; phoneNumber: string; … }.
// Each component calling this gets its own independent state.
export function useFormValues<T extends Record<string, string>>(initial: T) {
    type FieldErrors = Partial<Record<keyof T, string>>;

    const [values, setValues] = useState<T>(initial);
    const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
    const [formError, setFormError] = useState<string | null>(null);

    function handleChange(e: ChangeEvent<HTMLInputElement>) {
        // The DOM gives `name` as a plain string; TS can't prove it's one of T's keys.
        // It is, because every input's name matches a field. `as` records that trust.
        const name = e.target.name as keyof T;
        const { value } = e.target;
        setValues((v) => ({ ...v, [name]: value }));
        setFieldErrors((fe) => {
            if (!fe[name]) return fe;
            const next = { ...fe };
            delete next[name];
            return next;
        });
    }

    function clearErrors() {
        setFieldErrors({});
        setFormError(null);
    }

    // `err` comes from a catch block → unknown → check before using it
    function showError(err: unknown) {
        if (isApiErrorPayload(err) && err.details) setFieldErrors(err.details as FieldErrors);
        else setFormError(errorMessage(err));
    }

    const setFieldError = (name: keyof T, message: string) =>
        setFieldErrors((fe) => ({ ...fe, [name]: message }));

    return { values, fieldErrors, formError, handleChange, clearErrors, showError, setFieldError, setFormError };
}