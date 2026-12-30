import { useMemo, type Ref } from 'react';
import Svg, { G, Path, Rect, Text } from 'react-native-svg';

import type { EmergencyInfo } from '@/api/emergency-card.api';
import { QrColors } from '@/constants/theme';
import { contactLine, firstOnes, medicineLine, qrPath, wrap } from '@/features/emergency-card/card';

/** Size of the saved picture. */
export const PICTURE = { width: 1080, height: 2400 };

const QR = 470;
const LEFT = 90;

const TOP = 800;

type Line = { text: string; size: number; bold?: boolean; red?: boolean; gap?: number };

function lines(info: EmergencyInfo): Line[] {
  const people = firstOnes(info.contacts, 3);
  const medicines = firstOnes(info.medicines, 5);
  const all = (text: string, line: Omit<Line, 'text'>, width: number, max: number) =>
    wrap(text, width, max).map((part, i) => ({ ...line, text: part, gap: i ? 0 : line.gap }));
  return [
    ...(info.allergies.length ? all(`Allergies: ${info.allergies.join(', ')}`, { size: 42, bold: true, red: true }, 38, 2) : []),
    ...people.shown.flatMap((c) => all(`${c.phone}  ${contactLine(c)}`, { size: 42, bold: true, gap: 14 }, 38, 1)),
    ...(info.medicines.length ? [{ text: 'Medicines', size: 34, bold: true, red: true, gap: 22 }] : []),
    ...medicines.shown.flatMap((m) => all(medicineLine(m), { size: 34 }, 48, 1)),
    ...(medicines.more ? [{ text: `+ ${medicines.more} more: scan the code`, size: 34, bold: true }] : []),
  ];
}

/** Puts every line below the one before, under the code. */
function placed(info: EmergencyInfo) {
  let y = TOP + 130 + QR + 50;
  const rows = lines(info).map((line) => {
    y += line.size * 1.3 + (line.gap ?? 0);
    return { ...line, y };
  });
  return { rows, bottom: y + 50 };
}

/**
 * Picture for the lock screen. The top third stays empty for the clock and the bottom for the phone's buttons.
 * `ref.toDataURL` makes the PNG, so no extra native package is needed.
 */
export function LockScreenPicture({ info, url, width, ref }: { info: EmergencyInfo; url: string; width: number; ref?: Ref<Svg> }) {
  const qr = useMemo(() => qrPath(url), [url]);
  const top = TOP;
  const beside = LEFT + QR + 40;
  const name = wrap(info.name, 15, 2);
  const { rows, bottom } = placed(info);

  return (
    <Svg ref={ref} width={width} height={(width * PICTURE.height) / PICTURE.width} viewBox={`0 0 ${PICTURE.width} ${PICTURE.height}`}>
      <Rect width={PICTURE.width} height={PICTURE.height} fill={QrColors.wall} />
      <Rect x={50} y={top} width={980} height={bottom - top} rx={40} fill={QrColors.paper} />
      <Rect x={50} y={top} width={980} height={100} rx={40} fill={QrColors.red} />
      <Rect x={50} y={top + 50} width={980} height={50} fill={QrColors.red} />
      <Text x={540} y={top + 68} fontSize={48} fontWeight="bold" fill={QrColors.paper} textAnchor="middle">
        EMERGENCY - PLEASE HELP
      </Text>
      <G transform={`translate(${LEFT - 20} ${top + 120}) scale(${QR / qr.size})`}>
        <Path d={qr.path} fill={QrColors.ink} />
      </G>
      {name.map((part, i) => (
        <Text key={part + i} x={beside} y={top + 200 + i * 60} fontSize={50} fontWeight="bold" fill={QrColors.ink}>
          {part}
        </Text>
      ))}
      <Text x={beside} y={top + 330} fontSize={36} fill={QrColors.ink}>
        {info.age !== null ? `${info.age} years` : ''}
      </Text>
      <Text x={beside} y={top + 400} fontSize={36} fill={QrColors.ink}>
        Blood group
      </Text>
      <Text x={beside} y={top + 510} fontSize={110} fontWeight="bold" fill={QrColors.red}>
        {info.bloodGroup ?? '?'}
      </Text>
      <Text x={LEFT + QR / 2 - 20} y={top + 130 + QR + 20} fontSize={32} fontWeight="bold" fill={QrColors.ink} textAnchor="middle">
        Scan with a phone camera
      </Text>
      {rows.map((row, i) => (
        <Text key={i} x={LEFT} y={row.y} fontSize={row.size} fontWeight={row.bold ? 'bold' : 'normal'} fill={row.red ? QrColors.red : QrColors.ink}>
          {row.text}
        </Text>
      ))}
    </Svg>
  );
}
