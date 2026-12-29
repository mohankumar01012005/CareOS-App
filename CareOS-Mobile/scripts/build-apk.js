/**
 * Builds the CareOS APK on this PC instead of on Expo's computers. The app is the same: same code, same settings
 * (app.json, eas.json "production"), same signing key, and it still gets the updates of `npm run update:app`.
 *
 *   npm run build:apk              the real APK (needs the signing key, see TESTING.md "Build the APK on this PC")
 *   npm run build:apk -- --trial   signed with a test key: only to try whether building works, never give it to people
 *   ... -- --code 20               choose the build number yourself (it has to go up with every APK)
 *
 * Everything happens in a copy outside OneDrive with a short name, because Windows refuses very long paths.
 */
/* global __dirname */
const { execFileSync, spawnSync } = require('child_process');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const PROJECT = path.join(__dirname, '..');
const COPY = process.env.CAREOS_BUILD_DIR || 'C:/cb';
const CPP = 'C:/cx'; // C++ files get even longer names
/** Phones only install an APK over the old one when it is signed with this key. The website's invite links check it too. */
const OUR_KEY = 'c7c938368401360a1858c1181b5db3afb84416216a6840dba35b23e3e43eff0c';

const args = process.argv.slice(2);
const trial = args.includes('--trial');
const stop = (text) => {
  console.error(`\n✖ ${text}`);
  process.exit(1);
};
const say = (text) => console.log(`\n▶ ${text}`);
const read = (file) => fs.readFileSync(file, 'utf8');
const hash = (file) => (fs.existsSync(file) ? crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex') : '');
function run(command, options = {}) {
  const done = spawnSync(command, { cwd: COPY, stdio: 'inherit', shell: true, ...options });
  if (done.status !== 0) stop(`This step failed: ${command}`);
}

if (process.platform !== 'win32') stop('This script is for Windows.');
if (!fs.existsSync(path.join(PROJECT, 'google-services.json'))) stop('google-services.json is missing: the app would get no notifications.');

const { version } = JSON.parse(read(path.join(PROJECT, 'app.json'))).expo;
const { env, channel } = JSON.parse(read(path.join(PROJECT, 'eas.json'))).build.production;
if (!env.EXPO_PUBLIC_API_URL?.startsWith('https://')) stop('eas.json: the server address has to start with https://');

// ---------------------------------------------------------------- signing key
let key = null;
if (!trial) {
  const file = path.join(COPY, 'credentials.json');
  if (!fs.existsSync(file)) stop(`The signing key is missing (${file}). See TESTING.md, "Build the APK on this PC".`);
  key = JSON.parse(read(file)).android.keystore;
  key.file = path.resolve(COPY, key.keystorePath).replace(/\\/g, '/');
  if (!fs.existsSync(key.file)) stop(`credentials.json names a key file that is not there: ${key.file}`);
}

// ---------------------------------------------------------------- build number
const lastFile = path.join(COPY, 'last-build-number.txt');
let code = Number(args[args.indexOf('--code') + 1]) || 0;
if (!args.includes('--code')) {
  const last = fs.existsSync(lastFile) ? Number(read(lastFile)) : 17; // Expo has used the numbers up to 17
  code = trial ? last : last + 1;
}
if (!Number.isInteger(code) || code < 1) stop('--code needs a number');

// ---------------------------------------------------------------- the copy
say(`CareOS ${version} (${code})${trial ? ', TRIAL' : ''}: copying the project to ${COPY}`);
fs.mkdirSync(COPY, { recursive: true });
for (const folder of ['src', 'assets', 'plugins', 'modules']) {
  // robocopy: up to 7 means it worked
  const { status } = spawnSync('robocopy', [path.join(PROJECT, folder), path.join(COPY, folder), '/MIR', '/NFL', '/NDL', '/NJH', '/NJS', '/NP', '/XD', path.join(PROJECT, 'modules/sos-alarm/android/build')]);
  if (status === null || status > 7) stop(`Could not copy ${folder}`);
}
const stamp = path.join(COPY, 'installed.txt');
const lock = hash(path.join(PROJECT, 'package-lock.json'));
for (const file of ['package.json', 'package-lock.json', 'app.json', 'app.config.js', 'eas.json', 'tsconfig.json', 'google-services.json']) {
  fs.copyFileSync(path.join(PROJECT, file), path.join(COPY, file));
}
// The address of the live server, never the one from the project's own .env.
fs.writeFileSync(path.join(COPY, '.env'), Object.entries(env).map(([name, value]) => `${name}=${value}\n`).join(''));
Object.assign(process.env, env, { NODE_ENV: 'production', CI: '1' });

if (!fs.existsSync(stamp) || read(stamp) !== lock) {
  say('Installing the packages');
  run('npm ci --include=dev');
  fs.writeFileSync(stamp, lock);
}

say('Making the Android project');
run('npx expo prebuild --platform android --clean --no-install');
const android = path.join(COPY, 'android');
const sdk = (process.env.ANDROID_HOME || path.join(process.env.LOCALAPPDATA, 'Android/Sdk')).replace(/\\/g, '/');
fs.writeFileSync(path.join(android, 'local.properties'), `sdk.dir=${sdk}\n`);

// What Expo's computers add: channel for updates, build number, signing key. Passwords stay out of the files.
const manifest = path.join(android, 'app/src/main/AndroidManifest.xml');
const header = `<meta-data android:name="expo.modules.updates.UPDATES_CONFIGURATION_REQUEST_HEADERS_KEY" android:value="{&quot;expo-channel-name&quot;:&quot;${channel}&quot;}"/>`;
const before = read(manifest);
if (before.includes('UPDATES_CONFIGURATION_REQUEST_HEADERS_KEY')) stop('app.json now sets the update channel itself: remove that part from this script.');
fs.writeFileSync(manifest, before.replace('</application>', `  ${header}\n  </application>`));
fs.appendFileSync(
  path.join(android, 'app/build.gradle'),
  `
// Added by scripts/build-apk.js
android {
    defaultConfig { versionCode ${code} }
    externalNativeBuild { cmake { buildStagingDirectory = file('${CPP}') } }
${
  key
    ? `    signingConfigs {
        careos {
            storeFile file('${key.file}')
            storePassword System.getenv('CAREOS_STORE_PASSWORD')
            keyAlias System.getenv('CAREOS_KEY_ALIAS')
            keyPassword System.getenv('CAREOS_KEY_PASSWORD')
        }
    }
    buildTypes { release { signingConfig signingConfigs.careos } }`
    : ''
}
}
`,
);

say('Building the APK (the first time this takes long; keep the PC on)');
// No daemon: a helper left over from the last build keeps files open, and Windows then refuses to replace them.
run('.\\gradlew.bat :app:assembleRelease --no-daemon --max-workers=2 --console=plain', {
  cwd: android,
  env: { ...process.env, ...(key && { CAREOS_STORE_PASSWORD: key.keystorePassword, CAREOS_KEY_ALIAS: key.keyAlias, CAREOS_KEY_PASSWORD: key.keyPassword }) },
});

// ---------------------------------------------------------------- check it
say('Checking the APK');
const apk = path.join(android, 'app/build/outputs/apk/release/app-release.apk');
const tools = path.join(sdk, 'build-tools', fs.readdirSync(path.join(sdk, 'build-tools')).sort((a, b) => a.localeCompare(b, 'en', { numeric: true })).pop());
const aapt = (...what) => execFileSync(path.join(tools, 'aapt2.exe'), ['dump', ...what, apk], { encoding: 'utf8', maxBuffer: 1e8 });
const signer = execFileSync('java', ['-jar', path.join(tools, 'lib/apksigner.jar'), 'verify', '--print-certs', apk], { encoding: 'utf8' });
const badging = aapt('badging');
const tree = aapt('xmltree', '--file', 'AndroidManifest.xml');
const problems = [
  [badging.includes(`versionCode='${code}' versionName='${version}'`), 'wrong version'],
  [tree.includes(`"expo-channel-name":"${channel}"`), 'it would get no updates (channel missing)'],
  [!badging.includes('application-debuggable'), 'it is a debug build'],
  [trial || signer.includes(OUR_KEY), 'signed with another key: phones would not install it over the old app'],
].flatMap(([good, text]) => (good ? [] : [text]));
if (problems.length) stop(`Do not use this APK: ${problems.join('; ')}`);

const out = path.join(COPY, 'apk', `CareOS-${version}-${code}${trial ? '-TRIAL' : ''}.apk`);
fs.mkdirSync(path.dirname(out), { recursive: true });
fs.copyFileSync(apk, out);
if (!trial) fs.writeFileSync(lastFile, String(code));
console.log(`\n✔ ${out} (${Math.round(fs.statSync(out).size / 1e6)} MB)`);
