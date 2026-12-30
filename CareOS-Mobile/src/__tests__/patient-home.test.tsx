import { fireEvent, render } from '@testing-library/react-native';
import { router } from 'expo-router';

import { CallFamilyCard } from '@/components/home/CallFamilyCard';
import { HospitalCard } from '@/components/home/HospitalCard';
import { DoseCard } from '@/components/medicines/DoseCard';
import '@/i18n';

const mockAdd = jest.fn();
jest.mock('expo-router', () => ({ router: { push: jest.fn() } }));
jest.mock('@/features/documents/use-add-document', () => ({ useAddDocument: () => mockAdd }));

it('at the hospital: one tap to everything the doctor asks for, and to keep a new paper', async () => {
  const { getByLabelText } = await render(<HospitalCard onToast={jest.fn()} />);
  for (const [label, href] of [
    ['Show my details', '/documents/emergency'],
    ['Emergency QR card', '/emergency-card'],
    ['Show my health', '/health/brief'],
    ['My papers', '/documents'],
    ['Doctor visits', '/visits'],
  ]) {
    await fireEvent.press(getByLabelText(label));
    expect(router.push).toHaveBeenLastCalledWith(href);
  }
  await fireEvent.press(getByLabelText('Save a new paper'));
  expect(mockAdd).toHaveBeenCalledWith('camera');
});

it('call family lists only people with a number, three at most', async () => {
  const people = ['Asha', 'Ravi', 'Meena', 'Priya'].map((name, i) => ({ name, phone: `98000000${i}` }));
  const { getByLabelText, queryByLabelText, rerender, toJSON } = await render(<CallFamilyCard contacts={people} />);
  getByLabelText('Call Asha');
  expect(queryByLabelText('Call Priya')).toBeNull();
  await rerender(<CallFamilyCard contacts={[]} />);
  expect(toJSON()).toBeNull();
});

describe('a dose in the Medicines tab', () => {
  const dose = { medicationId: 'm1', slot: 'morning', name: 'Metformin', dosage: '500mg', form: 'tablet', doseQuantity: 1 } as never;
  const card = (self: boolean) => (
    <DoseCard dose={dose} view={{ state: 'todo' }} canRecord self={self} onOpen={jest.fn()} onGive={jest.fn()} onSkip={jest.fn()} onGiveNow={jest.fn()} />
  );
  it('says "I took it" to the patient and "Given" to the others', async () => {
    const { getByText, queryByText, rerender } = await render(card(true));
    getByText('I took it');
    expect(queryByText('Given ✓')).toBeNull();
    await rerender(card(false));
    expect(queryByText('I took it')).toBeNull();
  });
});
