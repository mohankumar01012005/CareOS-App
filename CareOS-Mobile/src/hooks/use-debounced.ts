import { useEffect, useState } from 'react';

/** The value once it has not changed for a moment, so typing does not send a request per letter. */
export function useDebounced<T>(value: T, ms = 400) {
  const [settled, setSettled] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setSettled(value), ms);
    return () => clearTimeout(timer);
  }, [value, ms]);
  return settled;
}
