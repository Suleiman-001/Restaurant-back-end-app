import { useState } from "react";
import { useAuth } from "./AuthContext";
import { ApiError } from "../api/client";
import { Link } from "react-router";

export default function LoginForm() {
    const { login, notice } = useAuth();
    const [username, setUsername] = useState('');
    const [password, setPassword] = useState('');
    const [error, setError] = useState(null);
    const [submitting, setSubmitting] = useState(false);

    async function handleSubmit(e) {
        e.preventDefault();
        setError(null);
        setSubmitting(true);
        try {
            await login(username.trim(), password);
        } catch (err) {
            if (err instanceof ApiError) {
                setError(err.message);
            }
            else {
                console.log('Login failed', err);
                setError("Can't reach the server. Please try again.");
            }
            setPassword('');
            setSubmitting(false);
        }
    }

    return (
        <>
            <form onSubmit={handleSubmit} noValidate={false}>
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
                    {submitting ? 'Signin in...' : 'Sign in'}
                </button>

            </form>
            <p>No account? <Link to="/signup">Create one</Link></p>
        </>
    );
}