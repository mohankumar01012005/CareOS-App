/**
 * CareOS design tokens — "Warm Trust" design system
 * (source: stitch_careos_family_caregiver_ui_kit/careos_warm_trust_design_system.md).
 *
 * - Deep Teal for actions and trust, Warm Saffron for highlights, on a Warm Cream canvas with white cards.
 * - Flat: 12dp corners and 1dp Soft Sand borders. No gradients, no shadows (except floating buttons).
 * - Icon + text + colour on every status. All text pairs meet WCAG AA.
 * - Noto Sans everywhere (crisp Latin; Android falls back to Noto Devanagari for Hindi).
 */

export const Colors = {
  // Brand
  primary: '#0F6B5C',
  primaryPressed: '#0A4F44', // "primary-dark"
  primarySoft: '#E4F2EF', // "primary-container"
  onPrimarySoft: '#0A4F44',
  onPrimary: '#FFFFFF',

  // Warm saffron accent
  accent: '#E08A1E',
  accentSoft: '#FDF2E3',
  /** Dark text on the saffron accent (kit on-accent). */
  onAccent: '#1F2A2E',
  onAccentSoft: '#7A4706',

  // Surfaces
  background: '#FBF7F0', // warm cream
  surface: '#FFFFFF',
  surfaceMuted: '#F4EFE6',
  border: '#E6DED2', // soft sand

  // Text
  text: '#1F2A2E',
  textSecondary: '#5B6B70',
  textDisabled: '#8E9A9E',

  // Status — always paired with an icon and a word, never colour alone.
  // Use the `on…Soft` colour for text/icons placed on the matching `…Soft` background.
  success: '#2E7D4F',
  successSoft: '#E7F4EC',
  onSuccessSoft: '#1B5433',
  warning: '#D98A00',
  warningSoft: '#FDF3DF',
  onWarningSoft: '#7A4B00',
  danger: '#C0392B', // "critical"
  dangerSoft: '#FBEAE8',
  onDangerSoft: '#8F251B',
  info: '#1D4ED8',
  infoSoft: '#E6EEFF',
} as const;

export type ColorName = keyof typeof Colors;

/** Noto Sans faces, loaded in the root layout. Use these instead of fontWeight (Android needs real faces). */
export const Fonts = {
  regular: 'NotoSans_400Regular',
  semibold: 'NotoSans_600SemiBold',
  bold: 'NotoSans_700Bold',
} as const;

export const Spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
  xxxl: 48,
} as const;

export const Radius = {
  sm: 8,
  md: 12,
  lg: 16,
  pill: 999,
} as const;

/**
 * Type scale from the design system (sizes in sp). Names map to the kit's tokens:
 * display = display-sm, title = headline-lg, heading = headline-md, titleMd = title-md,
 * body = body-md, label = label-lg, labelMd = label-md, small = body-sm, labelSm = label-sm.
 */
export const Typography = {
  display: { fontFamily: Fonts.bold, fontSize: 28, lineHeight: 36, letterSpacing: -0.2 },
  title: { fontFamily: Fonts.bold, fontSize: 24, lineHeight: 32, letterSpacing: -0.2 },
  heading: { fontFamily: Fonts.bold, fontSize: 20, lineHeight: 28 },
  titleMd: { fontFamily: Fonts.semibold, fontSize: 18, lineHeight: 26 },
  body: { fontFamily: Fonts.regular, fontSize: 16, lineHeight: 24 },
  bodyStrong: { fontFamily: Fonts.semibold, fontSize: 16, lineHeight: 24 },
  label: { fontFamily: Fonts.semibold, fontSize: 16, lineHeight: 22 },
  labelMd: { fontFamily: Fonts.semibold, fontSize: 14, lineHeight: 20 },
  small: { fontFamily: Fonts.regular, fontSize: 14, lineHeight: 20 },
  labelSm: { fontFamily: Fonts.semibold, fontSize: 12, lineHeight: 16, letterSpacing: 0.2 },
} as const;

export type TypographyVariant = keyof typeof Typography;

export const TouchTarget = {
  min: 48,
  primary: 48,
} as const;

/** Keep text readable at very large system font sizes without breaking every layout. */
export const MaxFontScale = 2;

export const MaxContentWidth = 640;
