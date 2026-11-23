import { useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { useCreateReservationMutation } from '../api/apiSlice';
import { todayInRestaurant } from '../util/format';

const EMPTY = { name: '', date: '', time: '', people: '2', phoneNumber: '', email: '', event: '' };
const OPTIONAL = ['phoneNumber', 'email', 'event'];

// Form values (all strings) → the API's contract
function buildPayload(values) {
    const body = {
        name: values.name.trim(),
        date: values.date,                 // already "YYYY-MM-DD"
        time: values.time,                 // already "HH:mm"
        people: Number(values.people),     // inputs give strings; the API wants a number
    };
    for (const key of OPTIONAL) {
        const v = values[key].trim();
        if (v) body[key] = v;              // omit empty optionals instead of sending ""
    }
    return body;
}

export default function NewReservationPage() {
    const [values, setValues] = useState(EMPTY);
    const [fieldErrors, setFieldErrors] = useState({});
    const [formError, setFormError] = useState(null);
    const [createReservation, { isLoading: submitting }] = useCreateReservationMutation();
    const navigate = useNavigate();

    function handleChange(e) {
        const { name, value } = e.target;
        setValues((v) => ({ ...v, [name]: value }));
        if (fieldErrors[name]) setFieldErrors((fe) => ({ ...fe, [name]: undefined }));
    }

    async function handleSubmit(e) {
        e.preventDefault();
        setFormError(null);
        setFieldErrors({});
        try {
            await createReservation(buildPayload(values)).unwrap();
            // No manual refetch: the LIST tag is invalidated, so the list updates itself
            navigate('/reservations');
        } catch (err) {
            // Already normalized by clientBaseQuery: { status, message, details? }
            if (err.details) setFieldErrors(err.details);
            else setFormError(err.message);
        }
    }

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
            <h1>New reservation</h1>

            {formError && <p role="alert">{formError}</p>}

            {field('name', 'Name on the reservation', { required: true, maxLength: 100, autoComplete: 'name' })}
            {field('date', 'Date', { type: 'date', required: true, min: todayInRestaurant() })}
            {field('time', 'Time', { type: 'time', required: true, step: 1800 })}
            {field('people', 'Guests', { type: 'number', required: true, min: 1, max: 30, step: 1 })}
            {field('phoneNumber', 'Phone (optional)', { type: 'tel', autoComplete: 'tel' })}
            {field('email', 'Email (optional)', { type: 'email', autoComplete: 'email' })}
            {field('event', 'Occasion (optional)', { maxLength: 200 })}

            <button type="submit" disabled={submitting}>
                {submitting ? 'Booking…' : 'Book'}
            </button>{' '}
            <Link to="/reservations">Cancel</Link>
        </form>
    );
}