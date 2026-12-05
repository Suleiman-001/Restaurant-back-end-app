import { useState, type FormEvent } from 'react';
import { Link } from 'react-router';
import { useAuth } from './useAuth';
import FormField from '../components/FormField';
import { useFormValues } from '../hooks/useFormValues';

type SignupValues = { username: string; email: string; password: string; confirm: string };
const EMPTY: SignupValues = { username: '', email: '', password: '', confirm: '' };

export default function SignupForm() {
    const { signup, login } = useAuth();
    const form = useFormValues(EMPTY);
    const [submitting, setSubmitting] = useState(false);

    async function handleSubmit(e: FormEvent<HTMLFormElement>) {
        e.preventDefault();
        form.clearErrors();

        // Client-only check: the server never sees `confirm`
        if (form.values.password !== form.values.confirm) {
            form.setFieldError('confirm', 'Passwords do not match');
            return;
        }

        setSubmitting(true);
        const username = form.values.username.trim();

        try {
            await signup(username, form.values.email.trim(), form.values.password);
        } catch (err) {
            form.showError(err);         // field errors under fields; 409/429/network at the top
            setSubmitting(false);
            return;
        }

        // The account now exists. A failure from here on must say so.
        try {
            await login(username, form.values.password);
        } catch (err) {
            console.error('Auto-login after signup failed:', err);
            form.setFormError('Account created, but signing in failed. Please sign in.');
            setSubmitting(false);
        }
    }

    // `keyof SignupValues`: fieldProps('usrname') is a compile error
    const fieldProps = (name: keyof SignupValues) => ({
        name,
        value: form.values[name],
        onChange: form.handleChange,
        error: form.fieldErrors[name],
        disabled: submitting,
        required: true,
    });

    return (
        <form onSubmit={handleSubmit}>
            <h1>Create account</h1>
            {form.formError && <p role="alert">{form.formError}</p>}

            <FormField
                {...fieldProps('username')}
                label="Username"
                autoComplete="username"
                minLength={3}
                maxLength={30}
                pattern="[A-Za-z0-9_.\-]+"
                title="3–30 characters: letters, numbers, _ . -"
            />
            <FormField {...fieldProps('email')} label="Email" type="email" autoComplete="email" />
            <FormField {...fieldProps('password')} label="Password" type="password" autoComplete="new-password" minLength={8} />
            <FormField {...fieldProps('confirm')} label="Confirm password" type="password" autoComplete="new-password" />

            <button type="submit" disabled={submitting}>
                {submitting ? 'Creating account…' : 'Create account'}
            </button>

            <p>Already have an account? <Link to="/login">Sign in</Link></p>
        </form>
    );
}