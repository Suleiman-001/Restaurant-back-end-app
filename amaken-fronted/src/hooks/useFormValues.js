import { useState } from 'react';

// Shared form logic. Each component that call this gets its own independent state.
export function useFormValues(initial) {
    const [values, setValues] = useState(initial);
    const [fieldErrors, setFieldErrors] = useState({});
    const [formError, setFormError] = useState(null);

    function handleChange(e) {
        const { name, value } = e.target;
        setValues((v) => ({ ...v, [name]: value }));
        setFieldErrors((fe) => (fe[name] ? { ...fe, [name]: undefined } : fe));
    }

    function clearErrors() {
        setFieldErrors({});
        setFormError(null);
    }

    // Error from clientBaseQuery: { status, message, details? }
    function showError(err) {
        if (err.details) setFieldErrors(err.details);
        else setFormError(err.message);
    }

    return { values, fieldErrors, formError, handleChange, clearErrors, showError };
}