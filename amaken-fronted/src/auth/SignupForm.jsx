import { useState } from 'react';
import { useAuth } from './AuthContext';
import { ApiError } from '../api/client';
import { Link } from 'react-router';

const EMPTY = { username: '', email: '', password: '', confirm: '' };

export default function SignupForm() {
    const { signup, login } = useAuth();
    const [values, setValues] = useState(EMPTY);
    const [fieldErrors, setFieldErrors] = useState({});
    const [formError, setFormError] = useState(null);
    const [submitting, setSubmitting] = useState(false);

    function handleChange(e) {
        const { name, value } = e.target;
        setValues(v => ({ ...v, [name]: value }));
        // Clear that field's error as soon as the user starts fixing it
        if (fieldErrors[name]) setFieldErrors(fe => ({ ...fe, [name]: undefined }));
    }

    async function handleSubmit(e) {
        e.preventDefault();
        setFormError(null);
        setFieldErrors({});

        // Client-only check: the server never sees `confirm`
        if (values.password !== values.confirm) {
            setFieldErrors({ confirm: 'Passwords do not match' });
            return;
        }

        setSubmitting(true);
        const username = values.username.trim();

        try {
            await signup(username, values.email.trim(), values.password);
        } catch (err) {
            if (err instanceof ApiError) {
                if (err.details) setFieldErrors(err.details);   // { field: message }
                else setFormError(err.message);                 // 409, 429, message-only 400
            } else {
                console.error('Signup failed:', err);
                setFormError("Can't reach the server. Please try again.");
            }
            setSubmitting(false);
            return;
        }

        // The account now exists. A failure from here on must say so.
        try {
            await login(username, values.password);
            // Success: AuthContext sets user, App re-renders, this form unmounts.
        } catch (err) {
            console.error('Auto-login after signup failed:', err);
            setFormError('Account created, but signing in failed. Please sign in.');
            setSubmitting(false);
        }
    }

    // Small helper so the 4 fields don't repeat the same 15 lines
    function field(name, label, props = {}) {
        const error = fieldErrors[name];
        return (
            <div>
                <label htmlFor={name}>{label}</label>
                <input
                    id={name}
                    name={name}
                    value={values[name]}
                    onChange={handleChange}
                    disabled={submitting}
                    required
                    aria-invalid={error ? 'true' : undefined}
                    aria-describedby={error ? `${name}-error` : undefined}
                    {...props}
                />
                {error && <p id={`${name}-error`} className="field-error">{error}</p>}
            </div>
        );
    }

    return (
        <form onSubmit={handleSubmit}>
            <h1>Create account</h1>

            {formError && <p role="alert">{formError}</p>}

            {field('username', 'Username', {
                autoComplete: 'username',
                minLength: 3,
                maxLength: 30,
                pattern: '[A-Za-z0-9_.\\-]+',   // server lowercases, so uppercase is fine to type
                title: '3–30 characters: letters, numbers, _ . -',
            })}
            {field('email', 'Email', { type: 'email', autoComplete: 'email' })}
            {field('password', 'Password', {
                type: 'password',
                autoComplete: 'new-password',   // password managers offer to generate one
                minLength: 8,
            })}
            {field('confirm', 'Confirm password', { type: 'password', autoComplete: 'new-password' })}

            <button type="submit" disabled={submitting}>
                {submitting ? 'Creating account…' : 'Create account'}
            </button>

            <p>Already have an account? <Link to="/login">Sign in</Link></p>
        </form>
    );
}