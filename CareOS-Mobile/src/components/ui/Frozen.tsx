import { memo, type ReactNode } from 'react';

/** Keeps showing the last content while something closes, so the text does not vanish halfway. */
export const Frozen = memo(
  function Frozen({ children }: { frozen: boolean; children: ReactNode }) {
    return children;
  },
  (_, next) => next.frozen,
);
