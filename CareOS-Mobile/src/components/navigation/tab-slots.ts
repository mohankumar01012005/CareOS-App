import { TouchTarget } from '@/constants/theme';

/** Widest the open tab gets; on narrow phones it takes what the others leave. */
const OPEN_WIDTH = 140;

/**
 * Where each tab sits in the bar: the open one is wide (icon + name), the others share the rest but
 * stay big enough for a finger. `active` is -1 when no tab in the bar is open.
 * `iconRoom` is the space the icon is centred in.
 */
export function tabSlots(room: number, count: number, active: number) {
  const open = active < 0 ? 0 : Math.min(OPEN_WIDTH, room - (count - 1) * TouchTarget.min);
  const closed = active < 0 ? room / count : (room - open) / (count - 1);
  return Array.from({ length: count }, (_, i) => ({
    x: i * closed + (active >= 0 && i > active ? open - closed : 0),
    width: i === active ? open : closed,
    iconRoom: closed,
  }));
}
