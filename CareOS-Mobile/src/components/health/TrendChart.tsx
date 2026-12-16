import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Polyline, Rect } from 'react-native-svg';

import { AppText } from '@/components/ui';
import { Colors, Radius, Spacing } from '@/constants/theme';

export type ChartPoint = { value: number; value2?: number | null; abnormal: boolean; label?: string };

const HEIGHT = 168;
const PAD = { top: 14, bottom: 14, left: 14, right: 14 };

/**
 * Simple line chart with the patient's normal range as a green band (kit screen 9).
 * Plain SVG — no chart library, so it stays light on cheap phones.
 * Red dots = readings outside the normal range.
 */
export function TrendChart({
  points,
  band,
  xLabels,
  accessibilityLabel,
}: {
  points: ChartPoint[];
  band: [number, number] | null;
  xLabels: string[];
  accessibilityLabel: string;
}) {
  const [width, setWidth] = useState(0);

  const values = points.flatMap((p) => [p.value, p.value2 ?? p.value]);
  const all = band ? [...values, band[0], band[1]] : values;
  let lo = Math.min(...all);
  let hi = Math.max(...all);
  const pad = Math.max((hi - lo) * 0.12, 2);
  lo -= pad;
  hi += pad;

  const innerW = Math.max(width - PAD.left - PAD.right, 1);
  const innerH = HEIGHT - PAD.top - PAD.bottom;
  const x = (i: number) => PAD.left + (points.length === 1 ? innerW / 2 : (i * innerW) / (points.length - 1));
  const y = (v: number) => PAD.top + innerH - ((v - lo) / (hi - lo || 1)) * innerH;

  const line = points.map((p, i) => `${x(i)},${y(p.value)}`).join(' ');
  const line2 = points.some((p) => p.value2 != null) ? points.map((p, i) => `${x(i)},${y(p.value2 ?? p.value)}`).join(' ') : null;

  return (
    <View style={styles.box} accessible accessibilityRole="image" accessibilityLabel={accessibilityLabel}>
      <View onLayout={(e) => setWidth(e.nativeEvent.layout.width)} style={{ height: HEIGHT }}>
        {width > 0 ? (
          <Svg width={width} height={HEIGHT}>
            {band ? (
              <Rect x={0} y={y(band[1])} width={width} height={Math.max(y(band[0]) - y(band[1]), 2)} fill={Colors.successSoft} rx={4} />
            ) : null}
            {line2 ? (
              <Polyline points={line2} fill="none" stroke={Colors.textDisabled} strokeWidth={2} strokeDasharray="5,4" />
            ) : null}
            {points.length > 1 ? (
              <Polyline points={line} fill="none" stroke={Colors.primary} strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" />
            ) : null}
            {points.map((p, i) => (
              <Circle key={i} cx={x(i)} cy={y(p.value)} r={p.abnormal ? 6 : 5} fill={p.abnormal ? Colors.danger : Colors.success} />
            ))}
          </Svg>
        ) : null}
      </View>
      <View style={styles.xLabels}>
        {xLabels.map((l, i) => (
          <AppText key={`${l}-${i}`} variant="labelSm" color="textSecondary">
            {l}
          </AppText>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    backgroundColor: Colors.background,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: Radius.sm,
    padding: Spacing.sm,
    gap: Spacing.xs,
  },
  xLabels: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.xs,
  },
});
