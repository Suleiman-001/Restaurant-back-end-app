// Must match the backend's RESTAURANT_TIMEZONE: times always mean restaurant time
export const RESTAURANT_TIMEZONE: string = import.meta.env.VITE_RESTAURANT_TIMEZONE ?? 'Europe/Rome';