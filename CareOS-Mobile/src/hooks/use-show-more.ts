import { useState } from 'react';

/** How many cards a long list draws at first, and how many more each "Show more" tap adds. */
export const SHOW_MORE_STEP = 20;

/**
 * Draw long lists in steps so low-end phones stay smooth (100 cards at once is slow on 2 GB RAM).
 * The count resets whenever `resetKey` changes (e.g. switching tab or filter).
 */
export function useShowMore(total: number, resetKey: string) {
  const [state, setState] = useState({ key: resetKey, count: SHOW_MORE_STEP });
  // Forget the old count as soon as the key changes, so going back to the first tab starts at 20 too.
  if (state.key !== resetKey) setState({ key: resetKey, count: SHOW_MORE_STEP });
  const count = state.key === resetKey ? state.count : SHOW_MORE_STEP;
  return {
    count,
    remaining: Math.max(0, total - count),
    more: () => setState({ key: resetKey, count: count + SHOW_MORE_STEP }),
  };
}
