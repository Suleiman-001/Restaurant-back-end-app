import { useEffect, useState } from 'react';

// Returns `value`, but only after it has stopped changing for `delay` ms.
export function useDebouncedValue(value, delay = 300) {
    const [debounced, setDebounced] = useState(value);

    useEffect(() => {
        const timer = setTimeout(() => setDebounced(value), delay);
        // Runs before the next effect (i.e. on the next keystroke): cancel the pending timer.
        // So only the LAST value, once typing pauses, ever gets through.
        return () => clearTimeout(timer);
    }, [value, delay]);

    return debounced;
}