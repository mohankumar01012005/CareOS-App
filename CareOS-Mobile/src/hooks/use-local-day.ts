import { useEffect, useState } from 'react';
import { AppState } from 'react-native';

import { localDateString } from '@/utils/time';

/** Today's date (YYYY-MM-DD), updated when the app is opened again on another day. */
export function useLocalDay() {
  const [today, setToday] = useState(() => localDateString());
  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active') setToday(localDateString());
    });
    return () => sub.remove();
  }, []);
  return today;
}
