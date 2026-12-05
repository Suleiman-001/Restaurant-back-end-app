import { useEffect, useState } from 'react';

// Generic: give it a T, get the same T back, only after `delay` ms without changes.
export function useDebouncedValue<T>(value: T, delay = 300): T {
    const [debounced, setDebounced] = useState(value);

    useEffect(() => {
        const timer = setTimeout(() => setDebounced(value), delay);
        return () => clearTimeout(timer);   // next change cancels the pending update
    }, [value, delay]);

    return debounced;
}