import { Text, type TextProps, type TextStyle } from 'react-native';

import { Fonts, MaxFontScale, Typography, type ColorName, type TypographyVariant } from '@/constants/theme';
import { useColors } from '@/hooks/use-theme';
import type { LanguageCode } from '@/i18n';
import { TEXT_SCALE, useSettingsStore } from '@/store/settings-store';

export type AppTextProps = TextProps & {
  variant?: TypographyVariant;
  color?: ColorName;
  align?: 'left' | 'center' | 'right';
};

const WEIGHT = { [Fonts.regular]: '400', [Fonts.semibold]: '600', [Fonts.bold]: '700' } as const;

/**
 * Our own font has only Latin and Hindi letters. For the other languages the phone's font is used:
 * it has a real bold for them, and their taller letters get a little more room.
 */
export function textStyle(variant: TypographyVariant, language: LanguageCode | null, scale = 1): TextStyle {
  const { fontFamily, ...type } = Typography[variant];
  const own = language === null || language === 'en' || language === 'hi';
  return {
    ...type,
    fontSize: type.fontSize * scale,
    lineHeight: type.lineHeight * scale * (own ? 1 : 1.15),
    ...(own ? { fontFamily } : { fontWeight: WEIGHT[fontFamily] }),
  };
}

/** The only text component screens should use. Respects system font scaling. */
export function AppText({ variant = 'body', color = 'text', align, style, ...rest }: AppTextProps) {
  const colors = useColors();
  const scale = TEXT_SCALE[useSettingsStore((s) => s.textSize)];
  const sized = textStyle(variant, useSettingsStore((s) => s.language), scale);
  return (
    <Text
      maxFontSizeMultiplier={MaxFontScale}
      style={[sized, { color: colors[color] }, align && { textAlign: align }, style]}
      {...rest}
    />
  );
}
