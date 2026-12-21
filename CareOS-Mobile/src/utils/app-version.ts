import { isRunningInExpoGo } from 'expo';
import * as Application from 'expo-application';
import Constants from 'expo-constants';
import * as Updates from 'expo-updates';

/**
 * "1.1.0 (6)": the version from app.json and the build number, which goes up with every APK, so a person can
 * tell us exactly which one they have. Expo Go would report its own build number, so it is left out there.
 */
export function appVersion() {
  const version = Constants.expoConfig?.version ?? Application.nativeApplicationVersion ?? '';
  const build = isRunningInExpoGo() ? null : Application.nativeBuildVersion;
  const base = build ? `${version} (${build})` : version;
  const update = updateDay();
  return update ? `${base} · ${update}` : base;
}

/** "22 Dec" when the app runs an update sent after the APK was built (EAS Update), else null. */
function updateDay() {
  try {
    if (!Updates.isEnabled || Updates.isEmbeddedLaunch || !Updates.createdAt) return null;
    return Updates.createdAt.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
  } catch {
    return null;
  }
}
