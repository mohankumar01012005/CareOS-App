import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render } from '@testing-library/react-native';

import type { DueDose } from '@/features/today/use-today';
import { DoseCard } from '@/components/medicines/DoseCard';
import { MedicineThumb } from '@/components/medicines/MedicinePhoto';
import '@/i18n';

const address = `/api/photos/${'a'.repeat(48)}`;
const dose: DueDose = { medicationId: 'm1', name: 'Metformin', dosage: '500mg', slot: 'morning', isLogged: false, logStatus: 'PENDING', photo: address };
const nothing = () => undefined;
const card = (d: DueDose) => (
  <QueryClientProvider client={new QueryClient()}>
    <DoseCard dose={d} view={{ state: 'todo' }} canRecord onOpen={nothing} onGive={nothing} onSkip={nothing} onGiveNow={nothing} />
  </QueryClientProvider>
);

describe('medicine photo', () => {
  it('is on the card of a dose, and the card looks the same as before without one', async () => {
    const withPhoto = await render(card(dose));
    expect(withPhoto.getByLabelText('Photo of Metformin')).toBeTruthy();
    const without = await render(card({ ...dose, photo: null }));
    expect(without.queryByLabelText('Photo of Metformin')).toBeNull();
    expect(without.getByText('Metformin 500mg')).toBeTruthy();
  });

  it('opens big with a tap', async () => {
    const { getByLabelText, queryByText, findByText } = await render(<MedicineThumb name="Metformin" photo={address} size={96} zoom />);
    expect(queryByText('Close photo')).toBeNull();
    await fireEvent.press(getByLabelText(/^Photo of Metformin\. Tap/));
    expect(await findByText('Close photo')).toBeTruthy();
  });

  it('ignores an address that is not ours or not https', async () => {
    const { toJSON } = await render(<MedicineThumb name="X" photo="file:///data/x.jpg" size={50} />);
    expect(toJSON()).toBeNull();
  });
});
