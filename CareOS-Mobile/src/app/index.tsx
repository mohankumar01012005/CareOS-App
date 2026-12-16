import { Redirect } from 'expo-router';

import { useSessionStore } from '@/store/session-store';
import { useSettingsStore } from '@/store/settings-store';

/** Entry point: decide where the user should start. */
export default function Index() {
  const status = useSessionStore((s) => s.status);
  const pendingInvite = useSessionStore((s) => s.pendingInviteToken);
  const language = useSettingsStore((s) => s.language);
  const seenIntro = useSettingsStore((s) => s.seenIntro);

  // Fresh install: choose language first, then the 3 welcome slides.
  if (!language) return <Redirect href="/language" />;

  // An invite link opened before logging in is finished first.
  if (pendingInvite) return <Redirect href={{ pathname: '/invite/[token]', params: { token: pendingInvite } }} />;
  if (status !== 'signedIn') return <Redirect href={seenIntro ? '/welcome' : '/intro'} />;
  // Home decides between "create circle", "choose patient" and the dashboard.
  return <Redirect href="/home" />;
}
