import { useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router';
import { skipToken } from '@reduxjs/toolkit/query/react';
import { useGetReservationQuery, useUpdateReservationMutation } from '../api/apiSlice';
import { formatSlot, toRestaurantDateTime, todayInRestaurant } from '../util/format';
import { readStateString } from '../util/params';
import { errorMessage } from '../util/errors';
import FormField from '../components/FormField';
import { useFormValues } from '../hooks/useFormValues';
import type { ContactChanges, Reservation, Scope, StaffReservation } from '../types/api';

type AnyReservation = Reservation | StaffReservation;

interface EditReservationPageProps {
    scope?: Scope;
    backTo?: string;
    backLabel?: string;
}

export default function EditReservationPage({
    scope = 'own',
    backTo = '/reservations',
    backLabel = 'Back to my reservations',
}: EditReservationPageProps) {
    const { id } = useParams();                  // string | undefined: TS can't see the route map
    const location = useLocation();
    // Return to the exact list URL we came from, if the link passed one (internal paths only)
    const fromState = readStateString(location.state, 'back');
    const back = fromState?.startsWith('/') ? fromState : backTo;

    // skipToken = "don't run this query": no id, no request
    const { data: reservation, error, isLoading } = useGetReservationQuery(id ? { id, scope } : skipToken);

    if (!id) return <p>Reservation not found.</p>;
    if (isLoading) return <p>Loading reservation…</p>;
    if (error || !reservation) {
        return (
            <div role="alert">
                <p>{errorMessage(error)}</p>
                <Link to={back}>{backLabel}</Link>
            </div>
        );
    }

    // Owner route: `user` is an id string. Admin route: a populated object (or null).
    // TS makes us say which case we mean, where JS read `.username` off a string by luck.
    const bookedBy = typeof reservation.user === 'object' ? reservation.user : null;

    return (
        <section>
            <h1>Edit reservation</h1>
            <p>
                Currently: <strong>{formatSlot(reservation.date)}</strong>
                {' · '}{reservation.people} {reservation.people === 1 ? 'guest' : 'guests'}
            </p>
            {bookedBy && (
                <p>Booked by <strong>{bookedBy.username}</strong> ({bookedBy.email})</p>
            )}

            {/* key = id: a different reservation gets a fresh form; a refetch keeps what was typed */}
            <ContactForm key={`contact-${reservation._id}`} reservation={reservation} scope={scope} back={back} />
            <SlotForm key={`slot-${reservation._id}`} reservation={reservation} scope={scope} back={back} />

            <p><Link to={back}>{backLabel}</Link></p>
        </section>
    );
}

interface FormProps {
    reservation: AnyReservation;
    scope: Scope;
    back: string;
}

// ─── Contact details: never touches slot accounting ───
const CONTACT_FIELDS = ['name', 'phoneNumber', 'email', 'event'] as const;
type ContactField = (typeof CONTACT_FIELDS)[number];
type ContactValues = Record<ContactField, string>;

// An explicit object, not Object.fromEntries: fromEntries returns { [k: string]: … }
// and loses the field names; this is checked against ContactValues key by key.
const toContactValues = (r: AnyReservation): ContactValues => ({
    name: r.name,
    phoneNumber: r.phoneNumber ?? '',
    email: r.email ?? '',
    event: r.event ?? '',
});

function ContactForm({ reservation, scope, back }: FormProps) {
    const [initial] = useState(() => toContactValues(reservation));   // snapshot, taken once
    const form = useFormValues(initial);
    const [update, { isLoading: saving }] = useUpdateReservationMutation();
    const navigate = useNavigate();

    // Only what changed. A cleared optional field → null ("remove it").
    const changes: ContactChanges = {};
    for (const key of CONTACT_FIELDS) {
        const value = form.values[key].trim();
        if (value !== initial[key]) changes[key] = value === '' && key !== 'name' ? null : value;
    }
    const dirty = Object.keys(changes).length > 0;

    async function handleSubmit(e: FormEvent<HTMLFormElement>) {
        e.preventDefault();
        form.clearErrors();
        try {
            await update({ id: reservation._id, scope, ...changes }).unwrap();
            navigate(back);
        } catch (err) {
            form.showError(err);
        }
    }

    const fieldProps = (name: ContactField) => ({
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
const SLOT_FIELDS = ['date', 'time', 'people'] as const;
type SlotValues = Record<(typeof SLOT_FIELDS)[number], string>;

function SlotForm({ reservation, scope, back }: FormProps) {
    const [initial] = useState<SlotValues>(() => ({
        ...toRestaurantDateTime(reservation.date),   // UTC → Rome "YYYY-MM-DD" + "HH:mm"
        people: String(reservation.people),          // inputs hold strings
    }));
    const form = useFormValues(initial);
    const [update, { isLoading: saving }] = useUpdateReservationMutation();
    const navigate = useNavigate();

    const dirty = SLOT_FIELDS.some((k) => form.values[k] !== initial[k]);

    async function handleSubmit(e: FormEvent<HTMLFormElement>) {
        e.preventDefault();
        form.clearErrors();
        try {
            // All three together: UpdateReservationArg rejects a partial slot change at compile time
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

    const fieldProps = (name: keyof SlotValues) => ({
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