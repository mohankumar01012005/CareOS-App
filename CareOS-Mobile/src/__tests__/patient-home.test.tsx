import { fireEvent, render } from '@testing-library/react-native';
import { router } from 'expo-router';

import { CallFamilyCard } from '@/components/home/CallFamilyCard';
import { HospitalCard } from '@/components/home/HospitalCard';
import { DoseCard } from '@/components/medicines/DoseCard';
import '@/i18n';

const mockAdd = jest.fn();
jest.mock('expo-router', () => ({ router: { push: jest.fn() } }));
let mockFamily: { name: string; phone: string | null; userId?: string }[] = [];
const mockCallNow = jest.fn();
jest.mock('@/features/sos/use-sos', () => ({ useFamilyToCall: () => mockFamily }));
jest.mock('@/features/calls/use-calls', () => ({ useCallsAvailable: () => true }));
jest.mock('@/features/calls/open-call', () => ({ callNow: (target: unknown) => mockCallNow(target) }));
jest.mock('@/features/circles/use-circles', () => ({ useActiveCircle: () => ({ circle: { id: 'c1', name: 'Papa', careRecipient: { fullName: 'Papa' } } }) }));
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

it('call family: three at most, by phone or inside CareOS, and video', async () => {
  mockFamily = ['Asha', 'Ravi', 'Meena', 'Priya'].map((name, i) => ({ name, phone: i === 1 ? null : `98000000${i}`, userId: i ? `u${i}` : undefined }));
  const { getByLabelText, queryByLabelText, rerender, toJSON } = await render(<CallFamilyCard />);
  getByLabelText('Call Asha');
  expect(queryByLabelText('Call Priya')).toBeNull();
  expect(queryByLabelText('Video call to Asha')).toBeNull(); // only the emergency contact, not in CareOS
  await fireEvent.press(getByLabelText('Call Ravi'));
  expect(mockCallNow).toHaveBeenLastCalledWith(expect.objectContaining({ circleId: 'c1', chatWith: 'u1', video: false }));
  await fireEvent.press(getByLabelText('Video call to Meena'));
  expect(mockCallNow).toHaveBeenLastCalledWith(expect.objectContaining({ chatWith: 'u2', video: true }));
  mockFamily = [];
  await rerender(<CallFamilyCard />);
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
