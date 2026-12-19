import type { ReactNode } from 'react';
import Svg, { Circle, Ellipse, G, Line, Path, Rect } from 'react-native-svg';

import type { Palette } from '@/constants/theme';
import { useColors } from '@/hooks/use-theme';

/**
 * Small drawings for the welcome slides and empty screens. Drawn in code (no image files), so they
 * add almost nothing to the app size, stay sharp on every phone and follow light / dark mode.
 * They only decorate: the words next to them say everything, so screen readers skip them.
 */

export type IllustrationName =
  | 'medicines'
  | 'family'
  | 'health'
  | 'notes'
  | 'tasks'
  | 'allDone'
  | 'documents'
  | 'bell'
  | 'search'
  | 'trend'
  | 'offline';

type Draw = (c: Palette) => ReactNode;

const tick = (x: number, y: number, size: number, color: string, width = 5) => (
  <Path
    d={`M${x} ${y} l${size * 0.35} ${size * 0.35} l${size * 0.65} ${-size * 0.7}`}
    stroke={color}
    strokeWidth={width}
    strokeLinecap="round"
    strokeLinejoin="round"
    fill="none"
  />
);

const heart = (x: number, y: number, s: number, color: string) => (
  <Path
    transform={`translate(${x} ${y}) scale(${s})`}
    d="M0 6 C0 -2 -12 -4 -12 5 C-12 12 -4 16 0 21 C4 16 12 12 12 5 C12 -4 0 -2 0 6 Z"
    fill={color}
  />
);

/** Skin and hair stay the same in both modes; people do not change colour at night. */
const SKIN = '#D9A071';
const SKIN_DARK = '#B97A4B';
const HAIR = '#33302E';
const GREY_HAIR = '#C9C6C0';

const person = (x: number, y: number, s: number, skin: string, hair: string, shirt: string, bun = false) => (
  <G transform={`translate(${x} ${y}) scale(${s})`}>
    <Path d="M-26 62 C-26 36 -14 28 0 28 C14 28 26 36 26 62 Z" fill={shirt} />
    <Rect x={-6} y={18} width={12} height={14} rx={5} fill={skin} />
    {bun ? <Circle cx={14} cy={-8} r={8} fill={hair} /> : null}
    <Circle cx={0} cy={8} r={17} fill={skin} />
    <Path d="M-18 8 C-20 -14 20 -14 18 8 C12 -2 2 -4 -4 -3 C-10 -2 -15 1 -18 8 Z" fill={hair} />
    <Path d="M-6 14 Q0 19 6 14" stroke={HAIR} strokeWidth={2} strokeLinecap="round" fill="none" />
    <Circle cx={-6} cy={8} r={1.7} fill={HAIR} />
    <Circle cx={6} cy={8} r={1.7} fill={HAIR} />
  </G>
);

const page = (c: Palette, x: number, y: number, w: number, h: number) => (
  <Rect x={x} y={y} width={w} height={h} rx={8} fill={c.surface} stroke={c.border} strokeWidth={2} />
);

const lines = (c: Palette, x: number, y: number, widths: number[], gap = 14) =>
  widths.map((w, i) => (
    <Line key={i} x1={x} y1={y + i * gap} x2={x + w} y2={y + i * gap} stroke={c.border} strokeWidth={5} strokeLinecap="round" />
  ));

const DRAWINGS: Record<IllustrationName, Draw> = {
  medicines: (c) => (
    <>
      {/* Bottle */}
      <Rect x={58} y={48} width={54} height={82} rx={10} fill={c.accent} />
      <Rect x={54} y={34} width={62} height={20} rx={6} fill={c.primary} />
      <Rect x={58} y={70} width={54} height={36} fill={c.surface} />
      <Path d="M85 78 v20 M75 88 h20" stroke={c.danger} strokeWidth={6} strokeLinecap="round" />
      {/* Strip of tablets */}
      <G transform="rotate(12 146 102)">
        <Rect x={124} y={72} width={44} height={60} rx={8} fill={c.surface} stroke={c.border} strokeWidth={2} />
        {[0, 1, 2].map((r) => [0, 1].map((k) => <Circle key={`${r}${k}`} cx={136 + k * 20} cy={84 + r * 18} r={6.5} fill={r === 0 ? c.border : c.success} />))}
      </G>
      <Circle cx={150} cy={46} r={18} fill={c.success} />
      {tick(142, 46, 16, c.surface)}
    </>
  ),
  family: (c) => (
    <>
      {person(60, 74, 0.9, SKIN, HAIR, c.primary)}
      {person(140, 74, 0.9, SKIN_DARK, HAIR, c.accent, true)}
      {person(100, 64, 1.1, SKIN, GREY_HAIR, c.success)}
      {heart(100, 14, 1.1, c.danger)}
    </>
  ),
  health: (c) => (
    <>
      {/* BP machine with its cuff */}
      <Path d="M132 92 C168 92 170 60 150 52" stroke={c.textSecondary} strokeWidth={5} fill="none" strokeLinecap="round" />
      <Rect x={130} y={30} width={36} height={30} rx={8} fill={c.primary} />
      <Rect x={44} y={52} width={92} height={74} rx={14} fill={c.surface} stroke={c.border} strokeWidth={2} />
      <Rect x={56} y={64} width={68} height={36} rx={6} fill={c.primarySoft} />
      <Path d="M62 83 h12 l6 -12 l8 22 l7 -14 l4 4 h16" stroke={c.primary} strokeWidth={4} strokeLinecap="round" strokeLinejoin="round" fill="none" />
      <Circle cx={72} cy={113} r={6} fill={c.accent} />
      <Circle cx={108} cy={113} r={6} fill={c.success} />
      {heart(54, 26, 1.1, c.danger)}
    </>
  ),
  notes: (c) => (
    <>
      {page(c, 58, 28, 78, 104)}
      <Rect x={58} y={28} width={78} height={20} rx={8} fill={c.primary} />
      {lines(c, 70, 64, [52, 44, 54, 30])}
      <G transform="rotate(40 144 94)">
        <Rect x={138} y={56} width={13} height={58} rx={3} fill={c.accent} />
        <Path d="M138 114 h13 l-6.5 14 Z" fill={c.text} />
        <Rect x={138} y={50} width={13} height={10} rx={3} fill={c.danger} />
      </G>
    </>
  ),
  tasks: (c) => (
    <>
      {page(c, 56, 32, 88, 104)}
      <Rect x={82} y={24} width={36} height={18} rx={7} fill={c.primary} />
      {[0, 1, 2].map((i) => (
        <G key={i}>
          <Rect x={68} y={56 + i * 25} width={16} height={16} rx={5} fill={i < 2 ? c.success : c.surface} stroke={i < 2 ? c.success : c.border} strokeWidth={2} />
          {i < 2 ? tick(71, 64 + i * 25, 10, c.surface, 3) : null}
          <Line x1={94} y1={64 + i * 25} x2={i === 1 ? 122 : 132} y2={64 + i * 25} stroke={c.border} strokeWidth={5} strokeLinecap="round" />
        </G>
      ))}
    </>
  ),
  allDone: (c) => (
    <>
      <Circle cx={100} cy={82} r={42} fill={c.success} />
      {tick(78, 84, 46, c.surface, 9)}
      <Circle cx={44} cy={52} r={5} fill={c.accent} />
      <Circle cx={158} cy={60} r={6} fill={c.primary} />
      <Circle cx={150} cy={118} r={4} fill={c.accent} />
      <Circle cx={52} cy={112} r={6} fill={c.primary} />
      {heart(148, 26, 0.6, c.danger)}
    </>
  ),
  documents: (c) => (
    <>
      <Path d="M44 46 a8 8 0 0 1 8 -8 h30 l10 12 h56 a8 8 0 0 1 8 8 v66 a8 8 0 0 1 -8 8 h-96 a8 8 0 0 1 -8 -8 Z" fill={c.primary} />
      {page(c, 64, 30, 70, 78)}
      <Circle cx={80} cy={48} r={8} fill={c.accent} />
      {lines(c, 96, 48, [26], 14)}
      {lines(c, 76, 70, [46, 34])}
      <Path d="M44 78 h112 v46 a8 8 0 0 1 -8 8 h-96 a8 8 0 0 1 -8 -8 Z" fill={c.accent} />
    </>
  ),
  bell: (c) => (
    <>
      <Path d="M100 28 a7 7 0 0 1 7 7 c18 4 27 18 27 38 c0 22 6 28 12 36 h-92 c6 -8 12 -14 12 -36 c0 -20 9 -34 27 -38 a7 7 0 0 1 7 -7 Z" fill={c.accent} />
      <Path d="M86 116 a14 14 0 0 0 28 0 Z" fill={c.primary} />
      <Path d="M150 40 h16 l-16 18 h16" stroke={c.textSecondary} strokeWidth={4} strokeLinecap="round" strokeLinejoin="round" fill="none" />
      <Path d="M138 22 h10 l-10 11 h10" stroke={c.textSecondary} strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" fill="none" />
    </>
  ),
  search: (c) => (
    <>
      {page(c, 50, 36, 74, 92)}
      {lines(c, 62, 56, [48, 36, 46, 28])}
      <Line x1={138} y1={106} x2={160} y2={130} stroke={c.accent} strokeWidth={12} strokeLinecap="round" />
      <Circle cx={118} cy={84} r={28} fill={c.primarySoft} stroke={c.primary} strokeWidth={8} />
    </>
  ),
  trend: (c) => (
    <>
      {page(c, 42, 32, 116, 98)}
      <Rect x={52} y={66} width={96} height={26} rx={4} fill={c.successSoft} />
      <Path d="M56 106 L78 84 L98 90 L120 62 L142 72" stroke={c.primary} strokeWidth={5} strokeLinecap="round" strokeLinejoin="round" fill="none" strokeDasharray="9 9" />
      {[[56, 106], [78, 84], [98, 90], [120, 62], [142, 72]].map(([x, y]) => (
        <Circle key={x} cx={x} cy={y} r={6} fill={c.surface} stroke={c.primary} strokeWidth={4} />
      ))}
    </>
  ),
  offline: (c) => (
    <>
      <Path d="M62 112 a24 24 0 0 1 2 -48 a34 34 0 0 1 66 -6 a27 27 0 0 1 8 54 Z" fill={c.surface} stroke={c.border} strokeWidth={3} />
      <Path d="M78 84 a32 32 0 0 1 44 0 M88 95 a18 18 0 0 1 24 0" stroke={c.textDisabled} strokeWidth={6} strokeLinecap="round" fill="none" />
      <Circle cx={100} cy={104} r={4} fill={c.textDisabled} />
      <Line x1={64} y1={42} x2={138} y2={128} stroke={c.accent} strokeWidth={8} strokeLinecap="round" />
    </>
  ),
};

export const ILLUSTRATIONS = Object.keys(DRAWINGS) as IllustrationName[];

export function Illustration({ name, width = 200 }: { name: IllustrationName; width?: number }) {
  const c = useColors();
  return (
    <Svg
      width={width}
      height={width * 0.8}
      viewBox="0 0 200 160"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants">
      <Ellipse cx={100} cy={82} rx={92} ry={66} fill={c.primarySoft} />
      <Ellipse cx={100} cy={142} rx={62} ry={7} fill={c.border} />
      {DRAWINGS[name](c)}
    </Svg>
  );
}
