import { RESTAURANT_TIMEZONE } from '../config';

// Building a formatter is relatively expensive, so build it once and reuse it
const slotFormatter = new Intl.DateTimeFormat('en-GB', {
    timeZone: RESTAURANT_TIMEZONE,
    weekday: 'short', day: 'numeric', month: 'short', year: 'numeric',
    hour: '2-digit', minute: '2-digit',
});

export const formatSlot = (value: string | Date): string => slotFormatter.format(new Date(value));

const partsFormatter = new Intl.DateTimeFormat('en-GB', {
    timeZone: RESTAURANT_TIMEZONE,
    year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit',
    hourCycle: 'h23',              // 00–23, never "24:00" for midnight
});

// A UTC instant → { date: "YYYY-MM-DD", time: "HH:mm" } in the RESTAURANT's zone,
// i.e. exactly what <input type="date"> and <input type="time"> expect.
export function toRestaurantDateTime(value: string | Date): { date: string; time: string } {
    const parts = partsFormatter.formatToParts(new Date(value));
    // A missing part would silently produce "undefined-12-05". Fail loudly instead.
    const get = (type: Intl.DateTimeFormatPartTypes): string => {
        const part = parts.find((p) => p.type === type);
        if (!part) throw new Error(`Formatted date is missing its "${type}" part`);
        return part.value;
    };
    return { date: `${get('year')}-${get('month')}-${get('day')}`, time: `${get('hour')}:${get('minute')}` };
}

export const todayInRestaurant = (): string => toRestaurantDateTime(new Date()).date;