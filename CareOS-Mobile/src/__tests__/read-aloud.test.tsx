import { act, fireEvent, render } from '@testing-library/react-native';
import * as Speech from 'expo-speech';

import type { ScheduleItem } from '@/api/today.api';
import { SpeakButton } from '@/components/speech/SpeakButton';
import { medicinesSpeech } from '@/features/speech/scripts';
import i18n from '@/i18n';
import { useSettingsStore } from '@/store/settings-store';

jest.mock('expo-speech', () => ({ speak: jest.fn(), stop: jest.fn(() => Promise.resolve()) }));
const speak = Speech.speak as jest.Mock;

const dose = (over: Partial<ScheduleItem>): ScheduleItem =>
  ({ medicationId: 'm1', name: 'Metformin', dosage: '500mg', form: 'tablet', doseQuantity: 1, foodTiming: 'after_meal', logStatus: 'PENDING', ...over }) as ScheduleItem;

beforeEach(async () => {
  speak.mockClear();
  (Speech.stop as jest.Mock).mockClear();
  useSettingsStore.setState({ readAloud: true });
  await i18n.changeLanguage('en');
});

describe('Read aloud: what is said', () => {
  const t = i18n.t.bind(i18n);

  it('says each medicine, how much, food, and whether it was given', () => {
    const text = medicinesSpeech(t, 'Morning medicines', [
      dose({ logStatus: 'TAKEN' }),
      dose({ medicationId: 'm2', name: 'Amlodipine', dosage: '5mg', foodTiming: undefined, logStatus: 'SKIPPED' }),
      dose({ medicationId: 'm3', name: 'Aspirin', dosage: '75mg' }),
    ]);
    expect(text).toMatch(/^Morning medicines\. /);
    expect(text).toContain('Metformin 500mg, 1 tablet');
    expect(text).toMatch(/Metformin[^.]*\. Given\./);
    expect(text).toMatch(/Amlodipine 5mg[^.]*\. Skipped\./);
    expect(text).toMatch(/Aspirin 75mg[^.]*\. Not given yet\./);
  });

  it('says so when there is nothing to read', () => {
    expect(medicinesSpeech(t, 'Morning medicines', [])).toBe('No medicines here.');
  });

  it('speaks Hindi words when the app is in Hindi', async () => {
    await i18n.changeLanguage('hi');
    const text = medicinesSpeech(i18n.t.bind(i18n), 'सुबह', [dose({ logStatus: 'TAKEN' })]);
    expect(text).toContain(i18n.t('speech.given'));
    expect(text).not.toContain('Given');
  });
});

describe('Read aloud: the Listen button', () => {
  it('reads the text with an Indian English voice, a little slower', async () => {
    const { getByLabelText } = await render(<SpeakButton text="Morning medicines." />);
    await fireEvent.press(getByLabelText('Listen'));
    expect(speak).toHaveBeenCalledTimes(1);
    expect(speak.mock.calls[0][0]).toBe('Morning medicines.');
    expect(speak.mock.calls[0][1]).toMatchObject({ language: 'en-IN', rate: 0.9 });
  });

  it.each(['hi', 'te', 'ta', 'kn'])('uses the %s voice when the app is in that language', async (lng) => {
    await i18n.changeLanguage(lng);
    const { getByLabelText } = await render(<SpeakButton text="सुबह की दवाइयाँ" />);
    await fireEvent.press(getByLabelText(i18n.t('speech.listen')));
    expect(speak.mock.calls[0][1]).toMatchObject({ language: `${lng}-IN` });
  });

  it('builds long text only when tapped', async () => {
    const build = jest.fn(() => 'Long text');
    const { getByLabelText } = await render(<SpeakButton text={build} />);
    expect(build).not.toHaveBeenCalled();
    await fireEvent.press(getByLabelText('Listen'));
    expect(build).toHaveBeenCalledTimes(1);
  });

  it('becomes Stop while speaking; a second tap stops; it goes back when the phone is done', async () => {
    const { getByLabelText, queryByLabelText } = await render(<SpeakButton text="Hello" />);
    await fireEvent.press(getByLabelText('Listen'));
    expect(getByLabelText('Stop')).toBeTruthy();
    await fireEvent.press(getByLabelText('Stop'));
    expect(Speech.stop).toHaveBeenCalled();
    expect(getByLabelText('Listen')).toBeTruthy();
    expect(speak).toHaveBeenCalledTimes(1);

    // Speak again and let the phone finish by itself.
    await fireEvent.press(getByLabelText('Listen'));
    await act(async () => speak.mock.calls[1][1].onDone());
    expect(queryByLabelText('Stop')).toBeNull();
    expect(getByLabelText('Listen')).toBeTruthy();
  });

  it('does not speak empty text', async () => {
    const { getByLabelText } = await render(<SpeakButton text="   " />);
    await fireEvent.press(getByLabelText('Listen'));
    expect(speak).not.toHaveBeenCalled();
  });

  it('stops speaking when the screen closes', async () => {
    const { getByLabelText, unmount } = await render(<SpeakButton text="Hello" />);
    await fireEvent.press(getByLabelText('Listen'));
    (Speech.stop as jest.Mock).mockClear();
    await act(async () => unmount());
    expect(Speech.stop).toHaveBeenCalled();
  });

  it('is hidden when Read aloud is Off in More', async () => {
    useSettingsStore.setState({ readAloud: false });
    const { queryByLabelText } = await render(<SpeakButton text="Hello" />);
    expect(queryByLabelText('Listen')).toBeNull();
  });
});
