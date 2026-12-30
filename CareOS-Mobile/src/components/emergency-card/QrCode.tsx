import { useMemo } from 'react';
import Svg, { Path, Rect } from 'react-native-svg';

import { QrColors } from '@/constants/theme';
import { qrPath } from '@/features/emergency-card/card';

/** Always black on white, also in dark mode: many phone cameras cannot read it the other way round. */
export function QrCode({ value, size, label }: { value: string; size: number; label: string }) {
  const qr = useMemo(() => qrPath(value), [value]);
  return (
    <Svg width={size} height={size} viewBox={`0 0 ${qr.size} ${qr.size}`} accessible accessibilityRole="image" accessibilityLabel={label}>
      <Rect width={qr.size} height={qr.size} fill={QrColors.paper} />
      <Path d={qr.path} fill={QrColors.ink} />
    </Svg>
  );
}
