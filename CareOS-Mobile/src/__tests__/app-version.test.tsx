import { render } from '@testing-library/react-native';
import { isRunningInExpoGo } from 'expo';

import { AppVersion } from '@/components/ui';
import '@/i18n';
import { appVersion } from '@/utils/app-version';

jest.mock('expo-application', () => ({ nativeApplicationVersion: '9.9.9', nativeBuildVersion: '6' }));
jest.mock('expo-constants', () => ({ __esModule: true, default: { expoConfig: { version: '1.1.0' } } }));
jest.mock('expo', () => ({ ...jest.requireActual('expo'), isRunningInExpoGo: jest.fn(() => false) }));

describe('app version', () => {
  it('shows the version and the build number of the installed app', async () => {
    const { getByText } = await render(<AppVersion />);
    expect(getByText(/1\.1\.0 \(6\)$/)).toBeTruthy();
  });

  it('leaves out the build number of Expo Go', () => {
    jest.mocked(isRunningInExpoGo).mockReturnValueOnce(true);
    expect(appVersion()).toBe('1.1.0');
  });
});
