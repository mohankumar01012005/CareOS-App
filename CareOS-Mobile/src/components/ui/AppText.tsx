import { Text, type TextProps } from 'react-native';

import { Colors, MaxFontScale, Typography, type ColorName, type TypographyVariant } from '@/constants/theme';
import { TEXT_SCALE, useSettingsStore } from '@/store/settings-store';

export type AppTextProps = TextProps & {
  variant?: TypographyVariant;
  color?: ColorName;
  align?: 'left' | 'center' | 'right';
};

/** The only text component screens should use. Respects system font scaling. */
export function AppText({ variant = 'body', color = 'text', align, style, ...rest }: AppTextProps) {
  const scale = TEXT_SCALE[useSettingsStore((s) => s.textSize)];
  const type = Typography[variant];
  const sized = scale === 1 ? type : { ...type, fontSize: type.fontSize * scale, lineHeight: type.lineHeight * scale };
  return (
    <Text
      maxFontSizeMultiplier={MaxFontScale}
      style={[sized, { color: Colors[color] }, align && { textAlign: align }, style]}
      {...rest}
    />
  );
}
