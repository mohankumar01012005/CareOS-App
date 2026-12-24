import { act, fireEvent, render } from '@testing-library/react-native';

import { INTRO_MS, LogoIntro } from '@/components/brand/LogoIntro';

const setup = async () => {
  const calls = { onShown: jest.fn(), onLeaving: jest.fn(), onDone: jest.fn() };
  return { ...calls, view: await render(<LogoIntro {...calls} />) };
};
const wait = (ms: number) => act(async () => void jest.advanceTimersByTime(ms));

describe('logo animation at the start', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it('opens the app even when the picture never loads', async () => {
    const { onShown, onDone } = await setup();
    await wait(2000);
    expect(onDone).not.toHaveBeenCalled();
    await wait(2000);
    expect(onShown).toHaveBeenCalled();
    expect(onDone).toHaveBeenCalledTimes(1);
  });

  it('a tap skips it, once', async () => {
    const { view, onLeaving, onDone } = await setup();
    await fireEvent.press(view.getByLabelText('CareOS'));
    await fireEvent.press(view.getByLabelText('CareOS'));
    await wait(INTRO_MS * 2);
    expect(onLeaving).toHaveBeenCalledTimes(1);
    expect(onDone).toHaveBeenCalledTimes(1);
  });
});
