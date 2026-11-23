import { RESTAURANT_TIMEZONE } from '../config';

// Building a formatter is relatively expensive, so build it once and reuse it
const slotFormatter = new Intl.DateTimeFormat('en-GB', {
    timeZone: RESTAURANT_TIMEZONE,
    weekday: 'short', day: 'numeric', month: 'short', year: 'numeric',
    hour: '2-digit', minute: '2-digit',
});

export const formatSlot = (iso) => slotFormatter.format(new Date(iso));