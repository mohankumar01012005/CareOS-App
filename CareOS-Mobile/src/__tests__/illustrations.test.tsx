import { render } from '@testing-library/react-native';

import { Illustration, ILLUSTRATIONS } from '@/components/illustrations/Illustration';
import { EmptyState } from '@/components/ui';

describe('drawings', () => {
  it.each(ILLUSTRATIONS)('%s can be drawn', async (name) => {
    const { toJSON } = await render(<Illustration name={name} />);
    expect(JSON.stringify(toJSON())).toContain('RNSVG');
  });

  it('are skipped by the screen reader, which reads the text under them', async () => {
    const { toJSON } = await render(<Illustration name="family" />);
    expect(JSON.stringify(toJSON())).toContain('no-hide-descendants');
  });

  it('are shown on empty screens, with their text', async () => {
    const { getByText, toJSON } = await render(<EmptyState icon="notes" title="No notes yet" message="Add the first one" />);
    expect(getByText('No notes yet')).toBeTruthy();
    expect(getByText('Add the first one')).toBeTruthy();
    expect(JSON.stringify(toJSON())).toContain('RNSVG');
  });
});
