import type { FormEvent } from 'react';
import { Link, useNavigate } from 'react-router';
import { useCreateReservationMutation } from '../api/apiSlice';
import { todayInRestaurant } from '../util/format';
import FormField from '../components/FormField';
import { useFormValues } from '../hooks/useFormValues';
import type { NewReservation } from '../types/api';

// Inputs hold strings; the API contract (NewReservation) doesn't. buildPayload converts.
type NewValues = {
    name: string; date: string; time: string; people: string;
    phoneNumber: string; email: string; event: string;
};
const EMPTY: NewValues = { name: '', date: '', time: '', people: '2', phoneNumber: '', email: '', event: '' };
const OPTIONAL = ['phoneNumber', 'email', 'event'] as const;

// Returning NewReservation means TS checks this matches what the API expects
function buildPayload(values: NewValues): NewReservation {
    const body: NewReservation = {
        name: values.name.trim(),
        date: values.date,                 // already "YYYY-MM-DD"
        time: values.time,                 // already "HH:mm"
        people: Number(values.people),
    };
    for (const key of OPTIONAL) {
        const v = values[key].trim();
        if (v) body[key] = v;              // omit empty optionals instead of sending ""
    }
    return body;
}

export default function NewReservationPage() {
    const form = useFormValues(EMPTY);
    const [createReservation, { isLoading: submitting }] = useCreateReservationMutation();
    const navigate = useNavigate();

    async function handleSubmit(e: FormEvent<HTMLFormElement>) {
        e.preventDefault();
        form.clearErrors();
        try {
            await createReservation(buildPayload(form.values)).unwrap();
            navigate('/reservations');     // the LIST tag is invalidated: the list updates itself
        } catch (err) {
            form.showError(err);
        }
    }

    const fieldProps = (name: keyof NewValues) => ({
        name,
        value: form.values[name],
        onChange: form.handleChange,
        error: form.fieldErrors[name],
        disabled: submitting,
    });

    return (
        <form onSubmit={handleSubmit}>
            <h1>New reservation</h1>
            {form.formError && <p role="alert">{form.formError}</p>}

            <FormField {...fieldProps('name')} label="Name on the reservation" required maxLength={100} autoComplete="name" />
            <FormField {...fieldProps('date')} label="Date" type="date" required min={todayInRestaurant()} />
            <FormField {...fieldProps('time')} label="Time" type="time" required step={1800} />
            <FormField {...fieldProps('people')} label="Guests" type="number" required min={1} max={30} step={1} />
            <FormField {...fieldProps('phoneNumber')} label="Phone (optional)" type="tel" autoComplete="tel" />
            <FormField {...fieldProps('email')} label="Email (optional)" type="email" autoComplete="email" />
            <FormField {...fieldProps('event')} label="Occasion (optional)" maxLength={200} />

            <button type="submit" disabled={submitting}>{submitting ? 'Booking…' : 'Book'}</button>{' '}
            <Link to="/reservations">Cancel</Link>
        </form>
    );
}