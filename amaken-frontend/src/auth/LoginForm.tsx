import { useState, type FormEvent } from 'react';
import { Link } from 'react-router';
import { useAuth } from './useAuth';
import { errorMessage } from '../util/errors';

export default function LoginForm() {
    const { login, notice } = useAuth();
    const [username, setUsername] = useState('');
    const [password, setPassword] = useState('');
    const [error, setError] = useState<string | null>(null);
    const [submitting, setSubmitting] = useState(false);

    async function handleSubmit(e: FormEvent<HTMLFormElement>) {
        e.preventDefault();
        setError(null);
        setSubmitting(true);
        try {
            await login(username.trim(), password);
            // Success: the auth slice sets user, GuestOnly redirects, this form unmounts
        } catch (err) {
            setError(errorMessage(err));
            setPassword('');
            setSubmitting(false);
        }
    }

    return (
        <>
            <form onSubmit={handleSubmit}>
                <h1>Sign in</h1>
                {notice && <p role="status">{notice}</p>}

                <label htmlFor="username">Username</label>
                <input
                    id="username"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    autoComplete="username"
                    required
                    disabled={submitting}
                />

                <label htmlFor="password">Password</label>
                <input
                    id="password"
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    autoComplete="current-password"
                    required
                    disabled={submitting}
                />

                {error && <p role="alert">{error}</p>}

                <button type="submit" disabled={submitting}>
                    {submitting ? 'Signing in…' : 'Sign in'}
                </button>
            </form>
            <p>No account? <Link to="/signup">Create one</Link></p>
        </>
    );
}