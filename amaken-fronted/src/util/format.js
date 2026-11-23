import { RESTAURANT_TIMEZONE } from '../config';

// Building a formatter is relatively expensive, so build it once and reuse it
const slotFormatter = new Intl.DateTimeFormat('en-GB', {
    timeZone: RESTAURANT_TIMEZONE,
    weekday: 'short', day: 'numeric', month: 'short', year: 'numeric',
    hour: '2-digit', minute: '2-digit',
});

export const formatSlot = (iso) => slotFormatter.format(new Date(iso));

const partsFormatter = new Intl.DateTimeFormat('en-GB', {
    timeZone: RESTAURANT_TIMEZONE,
    year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit',
    hourCycle: 'h23',              // 00–23, never "24:00" for midnight
});

// A UTC instant → { date: "YYYY-MM-DD", time: "HH:mm" } in the RESTAURANT's zone,
// i.e. exactly what <input type="date"> and <input type="time"> expect.
export function toRestaurantDateTime(value) {
    const p = Object.fromEntries(
        partsFormatter.formatToParts(new Date(value)).map((x) => [x.type, x.value])
    );
    return { date: `${p.year}-${p.month}-${p.day}`, time: `${p.hour}:${p.minute}` };
}

export const todayInRestaurant = () => toRestaurantDateTime(new Date()).date;