import { useEffect, useState } from 'react';

import { clock } from '@/features/calls/state';

/** "4:07", counting. Goes inside a text. */
export function CallTime({ since }: { since: number }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  return clock(now - since);
}
