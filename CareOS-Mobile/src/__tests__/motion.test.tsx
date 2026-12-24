import { act, fireEvent, render } from '@testing-library/react-native';
import { Text } from 'react-native';

import { BottomSheet, Toast } from '@/components/ui';
import { Pressable } from '@/components/ui/Pressable';
import { Motion, nextStagger } from '@/constants/motion';
import '@/i18n';

const nothing = () => undefined;

describe('motion', () => {
  it('cards that show together follow each other, but a long list never waits long', () => {
    const delays = Array.from({ length: 12 }, () => nextStagger(1_000));
    expect(delays.slice(0, 3)).toEqual([0, Motion.stagger, 2 * Motion.stagger]);
    expect(Math.max(...delays)).toBe(Motion.maxStagger * Motion.stagger);
    expect(nextStagger(5_000)).toBe(0);
  });

  it('a button still works and tells its style when it is pressed', async () => {
    const onPress = jest.fn();
    const style = jest.fn(() => ({}));
    const { getByRole } = await render(
      <Pressable accessibilityRole="button" onPress={onPress} style={style}>
        <Text>Give</Text>
      </Pressable>,
    );
    await fireEvent(getByRole('button'), 'pressIn', {});
    expect(style).toHaveBeenLastCalledWith(expect.objectContaining({ pressed: true }));
    await fireEvent(getByRole('button'), 'pressOut', {});
    expect(style).toHaveBeenLastCalledWith(expect.objectContaining({ pressed: false }));
    await fireEvent.press(getByRole('button'));
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('a toast keeps its words while it leaves, then it is gone', async () => {
    jest.useFakeTimers();
    const view = await render(<Toast visible message="Saved" okLabel="OK" onClose={nothing} />);
    await view.rerender(<Toast visible={false} message="" okLabel="OK" onClose={nothing} />);
    expect(view.queryByText('Saved', { includeHiddenElements: true })).toBeTruthy();
    await act(async () => void jest.advanceTimersByTime(Motion.exit + 50));
    expect(view.queryByText('Saved', { includeHiddenElements: true })).toBeNull();
    jest.useRealTimers();
  });

  it('a sheet keeps its content while it closes, and opens again at once', async () => {
    jest.useFakeTimers();
    const sheet = (visible: boolean, name: string) => (
      <BottomSheet visible={visible} title={name} onClose={nothing}>
        <Text>Why?</Text>
      </BottomSheet>
    );
    const hidden = { includeHiddenElements: true };
    const view = await render(sheet(true, 'Skip Metformin?'));
    await view.rerender(sheet(false, ''));
    expect(view.queryByText('Skip Metformin?', hidden)).toBeTruthy();
    await view.rerender(sheet(true, 'Skip Aspirin?'));
    await act(async () => void jest.advanceTimersByTime(Motion.exit + 50));
    expect(view.queryByText('Skip Aspirin?', hidden)).toBeTruthy();
    await view.rerender(sheet(false, ''));
    await act(async () => void jest.advanceTimersByTime(Motion.exit + 50));
    expect(view.queryByText('Why?', hidden)).toBeNull();
    jest.useRealTimers();
  });
});
