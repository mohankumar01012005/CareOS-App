/**
 * Screen tests for parts that do not exist in Expo Go (home screen widgets, notification buttons).
 * Needs a debug build of CareOS on the emulator, Metro and `npm run e2e:server` (see TESTING.md).
 *
 *   npm run e2e:native -- widgets        one flow from .maestro/native
 */
const { execFileSync, spawnSync } = require('child_process');
const path = require('path');

const APP = 'com.careos.app';
const DEVICE = process.env.E2E_DEVICE ?? 'emulator-5556';
const ADB = process.env.ADB ?? path.join(process.env.ANDROID_HOME ?? path.join(process.env.LOCALAPPDATA ?? '', 'Android/Sdk'), 'platform-tools/adb');
const adb = (...args) => execFileSync(ADB, ['-s', DEVICE, ...args], { encoding: 'utf8' });

// Only ever an emulator: the next lines delete the app's data.
if (!DEVICE.startsWith('emulator-')) throw new Error(`E2E_DEVICE must be an emulator, got ${DEVICE}`);

for (const port of [5000, 8081]) adb('reverse', `tcp:${port}`, `tcp:${port}`);
adb('shell', 'am', 'force-stop', APP);
adb('shell', 'pm', 'clear', APP);
// Metro only answers to "localhost"; a debug build asks for the PC's emulator address unless told otherwise.
const xml = `<map><string name="debug_http_host">localhost:8081</string></map>`;
adb('shell', `run-as ${APP} sh -c 'mkdir -p shared_prefs && echo "${xml.replace(/"/g, '\\"')}" > shared_prefs/${APP}_preferences.xml'`);
adb('shell', 'pm', 'grant', APP, 'android.permission.POST_NOTIFICATIONS');
// "Alarms & reminders", so a reminder rings at the exact minute.
adb('shell', 'cmd', 'appops', 'set', APP, 'SCHEDULE_EXACT_ALARM', 'allow');

const flow = process.argv[2];
const target = flow ? `.maestro/native/${flow}.yaml` : '.maestro/native';
// Quotes only around a full path: Windows looks for Maestro's files in the wrong folder when the bare name is quoted.
const maestro = process.env.MAESTRO ? `"${process.env.MAESTRO}"` : 'maestro';
const run = spawnSync(maestro, ['--device', DEVICE, 'test', target], { stdio: 'inherit', shell: true });
process.exit(run.status ?? 1);
