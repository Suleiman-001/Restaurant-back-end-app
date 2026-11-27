import { useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router';
import { useGetReservationQuery, useUpdateReservationMutation } from '../api/apiSlice';
import { formatSlot, toRestaurantDateTime, todayInRestaurant } from '../util/format';
import FormField from '../components/FormField';
import { useFormValues } from '../hooks/useFormValues';

// Page loads the data, handles loading, error, then renders the forms
export default function EditReservationPage({
    scope = 'own',
    backTo = '/reservations',
    backLabel = 'Back to my reservations',
}) {
    const { id } = useParams();
    const location = useLocation();
    // Return to the exact list URL we came from (filters + page), if the link passed it
    const back = location.state?.back ?? backTo;
    const { data: reservation, error, isLoading } = useGetReservationQuery({ id, scope });

    if (isLoading) return <p>Loading reservation...</p>;
    if (error) {
        return (
            <div role="alert">
                <p>{error.message}</p>
                <Link to="/reservations">Back to my reservations</Link>
            </div>
        );
    }

    return (
        <section>
            <h1>Edit reservation</h1>
            <p>
                Currently: <strong>{formatSlot(reservation.date)}</strong>
                {' . '}{reservation.people} {reservation.people === 1 ? 'guest' : 'guests'}
            </p>
            {/* Rendered only once data exists. key = id: a different reservation gets a
                fresh form; a refetch of the same one keeps what the user typed. */}
            <ContactForm key={`contact-${reservation._id}`} reservation={reservation} scope={scope} back={back} />
            <SlotForm key={`slot-${reservation._id}`} reservation={reservation} scope={scope} back={back} />

            <p><Link to={back}>{backLabel}</Link></p>
            {reservation.user?.username && (
                <p>Booked by <strong>{reservation.user.username}</strong>({reservation.user.email})</p>
            )}
        </section>
    )
}

// Contact details never touches slot accounting
const CONTACT_FIELDS = ['name', 'phoneNumber', 'email', 'event'];
const toContactValues = (r) => Object.fromEntries(CONTACT_FIELDS.map((k) => [k, r[k] ?? '']));

function ContactForm({ reservation, scope, back }) {
    const [initial] = useState(() => toContactValues(reservation));
    const form = useFormValues(initial);
    const [update, { isLoading: saving }] = useUpdateReservationMutation();
    const navigate = useNavigate();

    // Only what changed. A cleared optional field to null ("remove it").
    const changes = {};
    for (const key of CONTACT_FIELDS) {
        const value = form.values[key].trim();
        if (value !== initial[key]) changes[key] = value === '' && key !== 'name' ? null : value;
    }
    const dirty = Object.keys(changes).length > 0;

    async function handleSubmit(e) {
        e.preventDefault();
        form.clearErrors();
        try {
            await update({ id: reservation._id, scope, ...changes }).unwrap();
            navigate(back);
        } catch (err) {
            form.showError(err);
        }
    }

    const fieldProps = (name) => ({
        name,
        value: form.values[name],
        onChange: form.handleChange,
        error: form.fieldErrors[name],
        disabled: saving,
    });

    return (
        <form onSubmit={handleSubmit}>
            <h2>Contact details</h2>
            {form.formError && <p role="alert">{form.formError}</p>}

            <FormField {...fieldProps('name')} label="Name on the reservation" required maxLength={100} />
            <FormField {...fieldProps('phoneNumber')} label="Phone (optional)" type="tel" />
            <FormField {...fieldProps('email')} label="Email (optional)" type="email" />
            <FormField {...fieldProps('event')} label="Occasion (optional)" maxLength={200} />

            <button type="submit" disabled={!dirty || saving}>
                {saving ? 'Saving…' : 'Save contact details'}
            </button>
        </form>
    );
}

// ─── Date, time & guests: may return 409 if the slot is full ───
function SlotForm({ reservation, scope, back }) {
    const [initial] = useState(() => ({
        ...toRestaurantDateTime(reservation.date),        // UTC → Rome "YYYY-MM-DD" + "HH:mm"
        people: String(reservation.people),               // inputs hold strings
    }));
    const form = useFormValues(initial);
    const [update, { isLoading: saving }] = useUpdateReservationMutation();
    const navigate = useNavigate();

    const dirty = ['date', 'time', 'people'].some((k) => form.values[k] !== initial[k]);

    async function handleSubmit(e) {
        e.preventDefault();
        form.clearErrors();
        try {
            await update({
                id: reservation._id,
                scope,
                date: form.values.date,
                time: form.values.time,
                people: Number(form.values.people),
            }).unwrap();
            navigate(back);
        } catch (err) {
            form.showError(err);     // a 409 "Not enough availability" lands here
        }
    }

    const fieldProps = (name) => ({
        name,
        value: form.values[name],
        onChange: form.handleChange,
        error: form.fieldErrors[name],
        disabled: saving,
        required: true,
    });

    return (
        <form onSubmit={handleSubmit}>
            <h2>Date, time &amp; guests</h2>
            {form.formError && <p role="alert">{form.formError}</p>}

            <FormField {...fieldProps('date')} label="Date" type="date" min={todayInRestaurant()} />
            <FormField {...fieldProps('time')} label="Time" type="time" step={1800} />
            <FormField {...fieldProps('people')} label="Guests" type="number" min={1} max={30} step={1} />

            <button type="submit" disabled={!dirty || saving}>
                {saving ? 'Saving…' : 'Change booking'}
            </button>
        </form>
    );
}