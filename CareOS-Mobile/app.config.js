/**
 * Adds build-time checks on top of app.json (all app settings stay in app.json).
 *
 * On EAS cloud builds the local .env is NOT used (it is git-ignored), so the backend address must be
 * saved in EAS:  npx eas-cli env:create --environment preview --name EXPO_PUBLIC_API_URL --value https://... --visibility plaintext
 * Release Android builds block plain http://, so testers' phones need an https:// backend.
 */
const fs = require('fs');

const LOCAL_GOOGLE_SERVICES = './google-services.json';

module.exports = ({ config }) => {
  if (process.env.EAS_BUILD) {
    const url = process.env.EXPO_PUBLIC_API_URL ?? '';
    if (!url) {
      throw new Error(
        '[CareOS] EXPO_PUBLIC_API_URL is not set for this EAS build. Add it with `npx eas-cli env:create` (see MOBILE_PLAN.md / M5).',
      );
    }
    if (!url.startsWith('https://')) {
      throw new Error(
        `[CareOS] EXPO_PUBLIC_API_URL must start with https:// for an APK (Android blocks http:// in release builds). Got: ${url}`,
      );
    }
  }

  // The test app of `npm run phone:build` stands beside the real one on the same phone.
  const devApp = !!process.env.CAREOS_DEV_APP;
  if (devApp) {
    config.name = 'CareOS Dev';
    config.android = { ...config.android, package: `${config.android.package}.dev` };
  }

  // Push notifications on Android need the Firebase file. It is not in git (public repo): EAS builds get it
  // from the file variable GOOGLE_SERVICES_JSON. Without it the app works, but gets no push messages.
  const googleServices =
    process.env.GOOGLE_SERVICES_JSON ?? (fs.existsSync(LOCAL_GOOGLE_SERVICES) ? LOCAL_GOOGLE_SERVICES : null);
  if (googleServices) config.android = { ...config.android, googleServicesFile: googleServices };
  else if (process.env.EAS_BUILD) console.warn('[CareOS] GOOGLE_SERVICES_JSON is not set: this build gets no push messages.');

  // Invite links (https://<web app>/invite/<token>) open straight in the app. Android checks that the web
  // app allows this: CareOs/client/public/.well-known/assetlinks.json must list the APK's signing key.
  const webUrl = process.env.EXPO_PUBLIC_WEB_URL ?? '';
  if (webUrl.startsWith('https://') && !devApp) {
    config.android = {
      ...config.android,
      intentFilters: [
        ...(config.android?.intentFilters ?? []),
        {
          action: 'VIEW',
          autoVerify: true,
          data: [{ scheme: 'https', host: new URL(webUrl).host, pathPrefix: '/invite/' }],
          category: ['BROWSABLE', 'DEFAULT'],
        },
      ],
    };
  }
  return config;
};
