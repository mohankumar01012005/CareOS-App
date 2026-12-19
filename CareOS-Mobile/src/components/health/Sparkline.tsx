import Svg, { Circle, Polyline, Rect } from 'react-native-svg';

import { sparkline, type Band, type SparkPoint } from '@/features/health/chart';
import { useColors } from '@/hooks/use-theme';

const WIDTH = 96;
const HEIGHT = 36;

/** Mini chart next to a reading. The words beside it say the same, so screen readers skip it. */
export function Sparkline({ points, band }: { points: SparkPoint[]; band: Band }) {
  const colors = useColors();
  const s = sparkline(points, band, WIDTH, HEIGHT);
  return (
    <Svg width={WIDTH} height={HEIGHT} accessible={false} importantForAccessibility="no-hide-descendants">
      {s.band ? <Rect x={0} y={s.band.y} width={WIDTH} height={s.band.height} rx={3} fill={colors.successSoft} /> : null}
      <Polyline points={s.line} fill="none" stroke={colors.primary} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
      {s.dots.map((d, i) => (
        <Circle key={i} cx={d.x} cy={d.y} r={3.5} fill={d.abnormal ? colors.danger : colors.primary} stroke={colors.surface} strokeWidth={1} />
      ))}
    </Svg>
  );
}
