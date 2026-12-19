import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View, type GestureResponderEvent } from 'react-native';
import Animated, { Easing, useAnimatedProps, useSharedValue, withTiming } from 'react-native-reanimated';
import Svg, { Circle, G, Line, Polyline, Rect, Text as SvgText } from 'react-native-svg';

import { AppText, Pill, type IconName } from '@/components/ui';
import { Fonts, Radius, Spacing } from '@/constants/theme';
import { lineLength, nearestIndex, niceTicks, timePositions, valueRange, type Band } from '@/features/health/chart';
import { makeStyles, useColors } from '@/hooks/use-theme';

export type ChartPoint = {
  /** When it was measured (ms). */
  at: number;
  value: number;
  value2?: number | null;
  abnormal: boolean;
  /** For the line above the chart: "172/104 mmHg", "Today, 9:56 AM", and Normal / High / Low / Critical. */
  reading: string;
  when: string;
  status: { tone: 'success' | 'warning' | 'danger'; icon: IconName; label: string };
};

const HEIGHT = 190;
const PAD = { top: 12, bottom: 12, left: 36, right: 12 };
/** More normal readings than this: only the line and the abnormal dots, or it is just a row of dots. */
const MAX_DOTS = 30;
const DRAW_MS = 700;

const AnimatedPolyline = Animated.createAnimatedComponent(Polyline);

/**
 * Line chart with the patient's normal range as a green band (kit screen 9). Touch it or slide along it to read
 * any reading; it starts on the newest one. Plain SVG, so it stays light on cheap phones.
 * Give it a new `key` for other data: it then draws itself again from the start.
 */
export function TrendChart({
  points,
  band,
  xLabels,
  accessibilityLabel,
}: {
  points: ChartPoint[];
  band: Band;
  xLabels: string[];
  accessibilityLabel: string;
}) {
  const { t } = useTranslation();
  const colors = useColors();
  const styles = useStyles();
  const [width, setWidth] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);

  const chosen = Math.min(picked ?? points.length - 1, points.length - 1);
  const now = points[chosen];

  const { lo, hi } = valueRange(points.flatMap((p) => [p.value, p.value2 ?? p.value]), band);
  const innerH = HEIGHT - PAD.top - PAD.bottom;
  const y = (v: number) => PAD.top + (1 - (v - lo) / (hi - lo)) * innerH;
  const xs = timePositions(points.map((p) => p.at), PAD.left, Math.max(width - PAD.left - PAD.right, 1));
  const main = points.map((p, i) => ({ x: xs[i], y: y(p.value) }));
  const second = points.some((p) => p.value2 != null) ? points.map((p, i) => ({ x: xs[i], y: y(p.value2 ?? p.value) })) : null;
  const text = (list: { x: number; y: number }[]) => list.map((p) => `${p.x},${p.y}`).join(' ');
  const fewDots = points.length <= MAX_DOTS;

  const pick = (e: GestureResponderEvent) => setPicked(nearestIndex(xs, e.nativeEvent.locationX));
  const step = (by: number) => setPicked(Math.min(Math.max(chosen + by, 0), points.length - 1));

  return (
    <View
      style={styles.box}
      accessible
      accessibilityRole="adjustable"
      accessibilityLabel={accessibilityLabel}
      accessibilityValue={{ text: `${now.reading}, ${now.status.label}, ${now.when}` }}
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
      onAccessibilityAction={(e) => step(e.nativeEvent.actionName === 'increment' ? 1 : -1)}>
      <View style={styles.readout}>
        <View style={styles.flex}>
          <AppText variant="heading">{now.reading}</AppText>
          <AppText variant="small" color="textSecondary">
            {now.when}
          </AppText>
        </View>
        <Pill tone={now.status.tone} icon={now.status.icon} label={now.status.label} />
      </View>

      <View onLayout={(e) => setWidth(e.nativeEvent.layout.width)} onTouchStart={pick} onTouchMove={pick} style={styles.plot}>
        {width > 0 ? (
          <Svg width={width} height={HEIGHT} pointerEvents="none">
            {band ? (
              <Rect x={PAD.left} y={y(band[1])} width={width - PAD.left} height={Math.max(y(band[0]) - y(band[1]), 2)} fill={colors.successSoft} rx={4} />
            ) : null}
            {niceTicks(lo, hi).map((v) => (
              <G key={v}>
                <Line x1={PAD.left} x2={width} y1={y(v)} y2={y(v)} stroke={colors.border} strokeWidth={1} />
                <SvgText x={PAD.left - 6} y={y(v) + 4} fill={colors.textSecondary} fontFamily={Fonts.regular} fontSize={12} textAnchor="end">
                  {v}
                </SvgText>
              </G>
            ))}
            <Line x1={xs[chosen]} x2={xs[chosen]} y1={0} y2={HEIGHT} stroke={colors.textSecondary} strokeWidth={1} />
            {second && points.length > 1 ? (
              <Polyline points={text(second)} fill="none" stroke={colors.info} strokeWidth={2} strokeDasharray="5,4" />
            ) : null}
            {points.length > 1 ? <DrawnLine points={text(main)} length={lineLength(main)} color={colors.primary} /> : null}
            {points.map((p, i) =>
              p.abnormal || fewDots || i === chosen ? (
                <Circle
                  key={i}
                  cx={xs[i]}
                  cy={y(p.value)}
                  r={i === chosen ? 8 : 5}
                  fill={p.abnormal ? colors.danger : colors.primary}
                  stroke={colors.background}
                  strokeWidth={2}
                />
              ) : null,
            )}
            {second && now.value2 != null ? (
              <Circle cx={xs[chosen]} cy={y(now.value2)} r={5} fill={colors.info} stroke={colors.background} strokeWidth={2} />
            ) : null}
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
      {points.length > 1 ? (
        <AppText variant="small" color="textSecondary" align="center">
          {t('health.touchChart')}
        </AppText>
      ) : null}
    </View>
  );
}

/** Draws itself once from left to right (at once when the phone is set to fewer animations). */
function DrawnLine({ points, length, color }: { points: string; length: number; color: string }) {
  const left = useSharedValue(1);
  useEffect(() => {
    left.set(withTiming(0, { duration: DRAW_MS, easing: Easing.out(Easing.cubic) }));
  }, [left]);
  const animatedProps = useAnimatedProps(() => ({ strokeDashoffset: left.get() * length }));
  return (
    <AnimatedPolyline
      points={points}
      fill="none"
      stroke={color}
      strokeWidth={3}
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeDasharray={[length, length]}
      animatedProps={animatedProps}
    />
  );
}

const useStyles = makeStyles((colors) => ({
  flex: {
    flex: 1,
  },
  box: {
    backgroundColor: colors.background,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: Radius.sm,
    padding: Spacing.sm,
    gap: Spacing.xs,
  },
  readout: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    padding: Spacing.xs,
  },
  plot: {
    height: HEIGHT,
  },
  xLabels: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingLeft: PAD.left,
    paddingRight: Spacing.xs,
  },
}));
