import { render } from '@testing-library/react-native';
import Constants, { ExecutionEnvironment } from 'expo-constants';

import { AppVersion } from '@/components/ui';
import '@/i18n';
import { appVersion } from '@/utils/app-version';

jest.mock('expo-application', () => ({ nativeApplicationVersion: '9.9.9', nativeBuildVersion: '6' }));
jest.mock('expo-constants', () => ({
  __esModule: true,
  ...jest.requireActual('expo-constants'),
  default: { expoConfig: { version: '1.1.0' }, executionEnvironment: 'bare' },
}));

describe('app version', () => {
  afterEach(() => {
    Constants.executionEnvironment = ExecutionEnvironment.Bare;
  });

  it('shows the version and the build number of the installed app', async () => {
    const { getByText } = await render(<AppVersion />);
    expect(getByText(/1\.1\.0 \(6\)$/)).toBeTruthy();
  });

  it('leaves out the build number of Expo Go', () => {
    Constants.executionEnvironment = ExecutionEnvironment.StoreClient;
    expect(appVersion()).toBe('1.1.0');
  });
});
