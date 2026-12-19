/** Chart geometry without any drawing, shared by the Trends chart, the mini charts and the PDF. */

export type Band = [number, number] | null;

const STEPS = [1, 2, 2.5, 5, 10];

/** Round numbers for the side of the chart, about `want` of them, inside lo–hi. */
export function niceTicks(lo: number, hi: number, want = 3) {
  const rough = (hi - lo) / want;
  if (!(rough > 0)) return [];
  const power = 10 ** Math.floor(Math.log10(rough));
  const step = (STEPS.find((s) => s * power >= rough) ?? 10) * power;
  const ticks: number[] = [];
  for (let n = Math.ceil(lo / step); n * step <= hi; n++) ticks.push(Math.round(n * step * 100) / 100);
  return ticks;
}

/** Lowest and highest value to draw: every reading and the whole normal range fit, with a little air. */
export function valueRange(values: number[], band: Band) {
  const all = band ? [...values, ...band] : values;
  const lo = Math.min(...all);
  const hi = Math.max(...all);
  const air = Math.max((hi - lo) * 0.12, 1);
  return { lo: lo - air, hi: hi + air };
}

/** Left-to-right places by real time, so a week without readings looks like a week. */
export function timePositions(times: number[], left: number, width: number) {
  const first = Math.min(...times);
  const span = Math.max(...times) - first;
  return times.map((t) => left + (span ? ((t - first) / span) * width : width / 2));
}

export function nearestIndex(positions: number[], x: number) {
  let best = 0;
  positions.forEach((p, i) => {
    if (Math.abs(p - x) < Math.abs(positions[best] - x)) best = i;
  });
  return best;
}

export function lineLength(points: { x: number; y: number }[]) {
  return points.slice(1).reduce((sum, p, i) => sum + Math.hypot(p.x - points[i].x, p.y - points[i].y), 0);
}

export type SparkPoint = { at: number; value: number; abnormal: boolean };

/** A tiny line with the normal range behind it; only abnormal readings and the last one get a dot. */
export function sparkline(points: SparkPoint[], band: Band, width: number, height: number) {
  const pad = 4;
  const { lo, hi } = valueRange(points.map((p) => p.value), band);
  const y = (v: number) => Math.round((pad + (1 - (v - lo) / (hi - lo)) * (height - pad * 2)) * 10) / 10;
  const xs = timePositions(points.map((p) => p.at), pad, width - pad * 2).map((x) => Math.round(x * 10) / 10);
  const placed = points.map((p, i) => ({ x: xs[i], y: y(p.value), abnormal: p.abnormal }));
  return {
    line: placed.map((p) => `${p.x},${p.y}`).join(' '),
    band: band ? { y: y(band[1]), height: Math.max(y(band[0]) - y(band[1]), 1) } : null,
    dots: placed.filter((p, i) => p.abnormal || i === placed.length - 1),
  };
}
