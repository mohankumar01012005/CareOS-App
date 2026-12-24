import { startCovered, startsCovered } from '@/components/auth/cover';
import { panelShape } from '@/components/auth/panel-shape';

describe('panel of the log in pages', () => {
  it.each([568, 640, 800, 914, 1200])('leaves room for the form on a %i dp high screen', (height) => {
    const { left, right, lowest } = panelShape(height, 24, 0, false);
    expect(right).toBeGreaterThan(24);
    expect(lowest).toBeGreaterThan(left);
    expect(lowest).toBeLessThan(height * 0.36);
  });

  it('grows with large text and is smaller on long forms', () => {
    expect(panelShape(800, 24, 260, false).left).toBe(260);
    expect(panelShape(800, 24, 0, true).lowest).toBeLessThan(panelShape(800, 24, 0, false).lowest);
  });
});

it('only the page opened right from the landing page starts covered', () => {
  startCovered(10_000);
  expect(startsCovered(10_100)).toBe(true);
  expect(startsCovered(13_000)).toBe(false);
});
