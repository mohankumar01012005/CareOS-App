import { act, fireEvent, render, renderHook } from '@testing-library/react-native';

import { ShowMore } from '@/components/ui/ShowMore';
import { SHOW_MORE_STEP, useShowMore } from '@/hooks/use-show-more';
import '@/i18n';

describe('Show more on long lists', () => {
  it('draws 20 at first', async () => {
    expect(SHOW_MORE_STEP).toBe(20);
    const { result } = await renderHook(() => useShowMore(45, 'all'));
    expect(result.current.count).toBe(20);
    expect(result.current.remaining).toBe(25);
  });

  it('adds 20 more with each tap, until nothing is left', async () => {
    const { result } = await renderHook(() => useShowMore(45, 'all'));
    await act(async () => result.current.more());
    expect(result.current.count).toBe(40);
    expect(result.current.remaining).toBe(5);
    await act(async () => result.current.more());
    expect(result.current.remaining).toBe(0);
  });

  it('has nothing left for a short list', async () => {
    const { result } = await renderHook(() => useShowMore(7, 'all'));
    expect(result.current.remaining).toBe(0);
  });

  it('starts again at 20 when the tab or filter changes', async () => {
    const { result, rerender } = await renderHook(({ key }: { key: string }) => useShowMore(45, key), { initialProps: { key: 'all' } });
    await act(async () => result.current.more());
    expect(result.current.count).toBe(40);
    await rerender({ key: 'urgent' });
    expect(result.current.count).toBe(20);
    await rerender({ key: 'all' });
    expect(result.current.count).toBe(20);
  });

  // The first Button drawn in a test file loads the icon font: give a slow PC time.
  it('the button says how many are left and is hidden when none are', async () => {
    const onPress = jest.fn();
    const { getByText } = await render(<ShowMore remaining={5} onPress={onPress} />);
    await fireEvent.press(getByText('Show more (5 more)'));
    expect(onPress).toHaveBeenCalledTimes(1);
    const none = await render(<ShowMore remaining={0} onPress={onPress} />);
    expect(none.toJSON()).toBeNull();
  }, 20000);
});
