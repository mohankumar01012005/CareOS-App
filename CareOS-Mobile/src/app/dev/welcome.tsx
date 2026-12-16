import { Redirect } from 'expo-router';

import WelcomeScreen from '../welcome';

/** Developer-only: shows the landing screen even while logged in. */
export default function WelcomePreview() {
  if (!__DEV__) return <Redirect href="/" />;
  return <WelcomeScreen />;
}
