import { act, render } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';

import { AppText } from '@/components/ui';
import { MaxFontScale, Typography } from '@/constants/theme';
import { TEXT_SCALE, useSettingsStore } from '@/store/settings-store';

const sizeOf = async (variant: keyof typeof Typography) => {
  const { getByText } = await render(<AppText variant={variant}>Medicine</AppText>);
  const node = getByText('Medicine');
  return { style: StyleSheet.flatten(node.props.style), max: node.props.maxFontSizeMultiplier };
};

beforeEach(() => useSettingsStore.setState({ textSize: 'normal' }));

describe('Text size (More → Normal / Large)', () => {
  it('starts at Normal', () => {
    expect(useSettingsStore.getInitialState().textSize).toBe('normal');
  });

  it('Normal uses the sizes from the theme', async () => {
    for (const variant of ['body', 'title', 'label', 'small'] as const) {
      const { style } = await sizeOf(variant);
      expect(style.fontSize).toBe(Typography[variant].fontSize);
    }
  });

  it('Large makes every kind of text bigger, line height too, so lines do not overlap', async () => {
    useSettingsStore.setState({ textSize: 'large' });
    expect(TEXT_SCALE.large).toBeGreaterThan(1);
    for (const variant of ['body', 'title', 'label', 'small'] as const) {
      const { style } = await sizeOf(variant);
      expect(style.fontSize).toBeCloseTo(Typography[variant].fontSize * TEXT_SCALE.large);
      expect(style.lineHeight).toBeCloseTo(Typography[variant].lineHeight * TEXT_SCALE.large);
    }
  });

  it('body text is at least 16 at Normal and bigger at Large', async () => {
    expect((await sizeOf('body')).style.fontSize).toBeGreaterThanOrEqual(16);
    useSettingsStore.setState({ textSize: 'large' });
    expect((await sizeOf('body')).style.fontSize).toBeGreaterThan(Typography.body.fontSize);
  });

  it('text on screen grows at once when the choice changes', async () => {
    const { getByText } = await render(<AppText>Medicine</AppText>);
    const before = StyleSheet.flatten(getByText('Medicine').props.style).fontSize;
    await act(async () => useSettingsStore.getState().setTextSize('large'));
    const after = StyleSheet.flatten(getByText('Medicine').props.style).fontSize;
    expect(after).toBeGreaterThan(before);
  });

  it('still follows the phone font size, with a limit so screens do not break', async () => {
    const { max } = await sizeOf('body');
    expect(max).toBe(MaxFontScale);
    expect(MaxFontScale).toBeGreaterThan(1);
  });

  it('is remembered on the phone', () => {
    useSettingsStore.getState().setTextSize('large');
    const saved = useSettingsStore.persist.getOptions().partialize?.(useSettingsStore.getState()) as { textSize?: string };
    expect(saved.textSize).toBe('large');
  });
});
