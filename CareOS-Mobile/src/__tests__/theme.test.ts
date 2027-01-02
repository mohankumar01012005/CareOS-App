import { DarkColors, LightColors, type ColorName } from '@/constants/theme';

const channel = (c: number) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const luminance = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => channel(parseInt(hex.slice(i, i + 2), 16) / 255));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a: string, b: string) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};

/** Text colour on background, as the app uses them. */
const TEXT_PAIRS: [ColorName, ColorName][] = [
  ['text', 'background'],
  ['text', 'surface'],
  ['text', 'surfaceMuted'],
  ['textSecondary', 'background'],
  ['textSecondary', 'surface'],
  ['textSecondary', 'surfaceMuted'],
  ['primary', 'background'],
  ['primary', 'surface'],
  ['onPrimary', 'primary'],
  ['onPrimary', 'primaryPressed'],
  ['onPrimary', 'danger'],
  ['onPrimarySoft', 'primarySoft'],
  ['onAccentSoft', 'accentSoft'],
  ['onAccentSoft', 'surface'],
  ['onAccent', 'accent'],
  ['onSuccessSoft', 'successSoft'],
  ['onWarningSoft', 'warningSoft'],
  ['onDangerSoft', 'dangerSoft'],
  ['danger', 'surface'],
  ['danger', 'background'],
  ['onInverse', 'inverse'],
  ['accent', 'inverse'],
  ['text', 'panel'],
  ['onCall', 'callPage'],
  ['onCall', 'callTile'],
  ['onCall', 'callEnd'],
  ['onCall', 'callAnswer'],
  ['onCall', 'callButton'],
  ['onCallButtonOn', 'callButtonOn'],
];
/** Icons and chart lines only need 3:1. */
const ICON_PAIRS: [ColorName, ColorName][] = [
  ['success', 'surface'],
  ['danger', 'dangerSoft'],
  ['primary', 'primarySoft'],
  ['onAttach', 'attachGallery'],
  ['onAttach', 'attachCamera'],
  ['onAttach', 'attachVideo'],
  ['onAttach', 'attachDocument'],
];

describe.each([
  ['light', LightColors],
  ['dark', DarkColors],
])('%s colours', (_name, colors) => {
  it.each(TEXT_PAIRS)('%s is readable on %s', (fg, bg) => {
    expect(contrast(colors[fg], colors[bg])).toBeGreaterThanOrEqual(4.5);
  });
  it.each(ICON_PAIRS)('%s icons can be seen on %s', (fg, bg) => {
    expect(contrast(colors[fg], colors[bg])).toBeGreaterThanOrEqual(3);
  });
});

it('both themes have the same colour names', () => {
  expect(Object.keys(DarkColors).sort()).toEqual(Object.keys(LightColors).sort());
});
