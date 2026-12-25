import { fireEvent, render } from '@testing-library/react-native';

import { LanguageSetting } from '@/components/language/LanguageSetting';
import i18n, { LANGUAGES } from '@/i18n';
import { useSettingsStore } from '@/store/settings-store';

afterEach(async () => {
  await i18n.changeLanguage('en');
  useSettingsStore.setState({ language: null });
});

describe('Language choice in More', () => {
  it('opens the five languages, changes the app and closes again', async () => {
    const { getByTestId, queryByTestId, findByLabelText } = await render(<LanguageSetting />);
    await findByLabelText('Choose your language: English');
    expect(queryByTestId('language-te')).toBeNull();

    await fireEvent.press(getByTestId('language-setting'));
    for (const l of LANGUAGES) getByTestId(`language-${l.code}`);

    await fireEvent.press(getByTestId('language-te'));
    expect(useSettingsStore.getState().language).toBe('te');
    await findByLabelText('మీ భాషను ఎంచుకోండి: తెలుగు');
    expect(queryByTestId('language-te')).toBeNull();
  });
});
