/**
 * The curved panel on top of the log in pages: from `left` on the left edge it dips a little and then
 * climbs to `right` on the right edge. All in dp from the top of the screen.
 */
export function panelShape(height: number, top: number, textBottom: number, compact: boolean) {
  const size = Math.min(height, 960) * (compact ? 0.72 : 1);
  const left = Math.round(Math.max(top + size * 0.19, textBottom));
  const right = Math.round(left - size * 0.14);
  const control = Math.round(left + size * 0.18);
  // Lowest point of y(t) = left + 2(control - left)·t(1 - t) - (left - right)·t²
  const a = 2 * (control - left);
  const t = a / (2 * (a + (left - right)));
  const lowest = Math.ceil(left + a * t * (1 - t) - (left - right) * t * t);
  return { left, right, control, lowest };
}
