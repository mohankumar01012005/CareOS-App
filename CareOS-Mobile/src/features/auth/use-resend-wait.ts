import { useEffect, useState } from 'react';

/** The server sends at most one code a minute, so count down before "Send again" works. */
const RESEND_WAIT_SECONDS = 60;

export function useResendWait(sentAt: number | null) {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (sentAt === null) return;
    const timer = setInterval(() => {
      setNow(Date.now());
      if (Date.now() - sentAt >= RESEND_WAIT_SECONDS * 1000) clearInterval(timer);
    }, 1000);
    return () => clearInterval(timer);
  }, [sentAt]);

  if (sentAt === null) return 0;
  const left = RESEND_WAIT_SECONDS - Math.floor((now - sentAt) / 1000);
  return Math.min(RESEND_WAIT_SECONDS, Math.max(0, left));
}
