/**
 * CareOS design tokens — "Warm Trust" design system
 * (source: stitch_careos_family_caregiver_ui_kit/careos_warm_trust_design_system.md).
 *
 * - Deep Teal for actions and trust, Warm Saffron for highlights, on a Warm Cream canvas with white cards.
 * - Flat: 12dp corners and 1dp Soft Sand borders. No gradients, no shadows (except floating buttons).
 * - Icon + text + colour on every status. All text pairs meet WCAG AA.
 * - Noto Sans everywhere (crisp Latin; Android falls back to Noto Devanagari for Hindi).
 */

export const LightColors = {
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

  // Thin borders around the matching soft background
  primaryBorder: '#A4CAC3',
  accentBorder: '#F1C894',
  successBorder: '#B0D0BD',
  warningBorder: '#F2D49C',
  dangerBorder: '#E9B5B0',

  // Messages that pop up over the page (toast)
  inverse: '#1F2A2E',
  onInverse: '#FFFFFF',

  // Floating tab bar: colour over the blur, colour without blur, thin edge, the open tab, shadow
  glass: 'rgba(200, 214, 208, 0.38)',
  glassFrosted: 'rgba(225, 232, 227, 0.95)',
  glassEdge: 'rgba(255, 255, 255, 0.75)',
  glassMark: '#FFFFFF',
  onGlassMark: '#0F6B5C',
  glassShadow: 'rgba(31, 42, 46, 0.22)',

  // Log in pages: the curved panel on top, and the edge that looks out below it
  panel: '#C3E0D9',
  panelEdge: '#6DB3A5',

  // Chat: what can be sent. Only to tell the buttons apart; not green, orange or red, which mean something.
  attachGallery: '#7B4BC4',
  attachCamera: '#C2387A',
  attachVideo: '#1F74B8',
  attachDocument: '#4C5BC9',
  onAttach: '#FFFFFF',

  // During a call: dark green in both themes, as behind a picture. Button, button that is on, what is written on them
  callPage: '#0B3F37',
  callTile: '#15564B',
  callButton: '#2B6157',
  callButtonOn: '#FFFFFF',
  onCallButtonOn: '#0B3F37',
  onCall: '#FFFFFF',
  callEnd: '#C0392B',
  callAnswer: '#2E7D4F',
  callShade: 'rgba(6, 35, 30, 0.72)',
} as const;

export type ColorName = keyof typeof LightColors;
export type Palette = Readonly<Record<ColorName, string>>;

/**
 * The same names for dark mode. Strong colours are lighter here, so what is written on them
 * (`onPrimary`) is dark. Components never pick a palette themselves: use `hooks/use-theme.ts`.
 */
export const DarkColors: Palette = {
  primary: '#63C7B4',
  primaryPressed: '#4FB3A0',
  primarySoft: '#17352F',
  onPrimarySoft: '#A5E3D6',
  onPrimary: '#06231E',

  accent: '#EBA451',
  accentSoft: '#3A2A14',
  onAccent: '#1F2A2E',
  onAccentSoft: '#F6CB94',

  background: '#11181A',
  surface: '#1B2426',
  surfaceMuted: '#253033',
  border: '#364346',

  text: '#ECEFEE',
  textSecondary: '#A9B6B8',
  textDisabled: '#76858A',

  success: '#6CC592',
  successSoft: '#183224',
  onSuccessSoft: '#A8E3BF',
  warning: '#EDAE3F',
  warningSoft: '#38290F',
  onWarningSoft: '#F5CF8E',
  danger: '#F08A7E',
  dangerSoft: '#40201D',
  onDangerSoft: '#F9BDB5',
  info: '#8FB0FF',
  infoSoft: '#1D2A4A',

  primaryBorder: '#326860',
  accentBorder: '#785529',
  successBorder: '#35654A',
  warningBorder: '#775720',
  dangerBorder: '#7E453F',

  inverse: '#37464A',
  onInverse: '#FFFFFF',

  glass: 'rgba(58, 74, 78, 0.4)',
  glassFrosted: 'rgba(43, 55, 58, 0.96)',
  glassEdge: 'rgba(255, 255, 255, 0.14)',
  glassMark: '#D9E6E2',
  onGlassMark: '#0A4F44',
  glassShadow: 'rgba(0, 0, 0, 0.5)',

  panel: '#1D463E',
  panelEdge: '#3B8475',

  attachGallery: '#8A5CD0',
  attachCamera: '#C94A88',
  attachVideo: '#2E82C6',
  attachDocument: '#5F6DD6',
  onAttach: '#FFFFFF',

  // During a call: dark green in both themes, as behind a picture. Button, button that is on, what is written on them
  callPage: '#0A2A25',
  callTile: '#12433B',
  callButton: '#2B6157',
  callButtonOn: '#FFFFFF',
  onCallButtonOn: '#0B3F37',
  onCall: '#FFFFFF',
  callEnd: '#C0392B',
  callAnswer: '#2E7D4F',
  callShade: 'rgba(6, 35, 30, 0.72)',
};

/** The emergency QR card and its lock screen picture: the same in light and dark mode, so cameras can read it. */
export const QrColors = {
  paper: '#FFFFFF',
  ink: '#000000',
  red: '#B3261E',
  wall: '#10201D',
} as const;

/** Colours that belong to other companies' logos. */
export const LogoColors = {
  facebook: '#1877F2',
  googleBlue: '#4285F4',
  googleGreen: '#34A853',
  googleYellow: '#FBBC05',
  googleRed: '#EA4335',
} as const;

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

/** The look of every card: white (or dark) surface, thin border, 12 dp corners. Padding is up to the card. */
export const cardSurface = (colors: Palette) => ({
  backgroundColor: colors.surface,
  borderRadius: Radius.md,
  borderWidth: 1,
  borderColor: colors.border,
});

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
