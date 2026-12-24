import { Easing } from 'react-native-reanimated';

/**
 * One set of timings for the whole app, so every screen moves the same way: quick, soft, no bouncing.
 * Only opacity and transforms are animated (never sizes or positions in the layout), which keeps
 * cheap phones smooth. Reanimated skips all of it when the phone is set to fewer animations.
 */
export const Motion = {
  /** Button goes down / comes back up. */
  pressIn: 90,
  pressOut: 180,
  /** A finger that starts to scroll should not make the card under it shrink. */
  pressDelay: 40,
  /** Cards and pages coming in, one shortly after the other. */
  appear: 280,
  stagger: 35,
  maxStagger: 6,
  /** Sheets, toasts. Leaving is always faster than coming in. */
  enter: 300,
  exit: 180,
  colour: 140,
  tab: 220,
} as const;

/** Starts fast and lands softly. */
export const EASE_OUT = Easing.bezier(0.2, 0.8, 0.2, 1);
/** For things that leave the screen. */
export const EASE_IN = Easing.bezier(0.4, 0, 1, 1);

let last = 0;
let count = 0;

/**
 * Delay for the next card. Cards that appear together follow each other; after a short pause the
 * count starts again. Only the first few wait, so a long list is never slow to show.
 */
export function nextStagger(now = Date.now()) {
  count = now - last > 100 ? 0 : count + 1;
  last = now;
  return Math.min(count, Motion.maxStagger) * Motion.stagger;
}
