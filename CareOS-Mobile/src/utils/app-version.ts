import * as Application from 'expo-application';
import Constants, { ExecutionEnvironment } from 'expo-constants';

/**
 * "1.1.0 (6)": the version from app.json and the build number, which goes up with every APK, so a person can
 * tell us exactly which one they have. Expo Go would report its own build number, so it is left out there.
 */
export function appVersion() {
  const version = Constants.expoConfig?.version ?? Application.nativeApplicationVersion ?? '';
  const build = Constants.executionEnvironment === ExecutionEnvironment.StoreClient ? null : Application.nativeBuildVersion;
  return build ? `${version} (${build})` : version;
}
