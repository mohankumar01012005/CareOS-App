/**
 * "CareOS Dev": the real app with everything Expo Go does not have (chat notifications, SOS alarm, widgets), on a
 * phone with a USB cable. It loads the code from this PC, so changes show at once. It has its own name and place on
 * the phone: the installed CareOS stays as it is.
 *
 *   npm run phone          connect the phone and open CareOS Dev (starts Metro if it is not running)
 *   npm run phone:build    make CareOS Dev and install it; again only when native code, app.json or a package changes
 *
 * More than one phone connected, or an emulator: set ANDROID_SERIAL to the one to use (`adb devices`).
 */
/* global __dirname */
const { execFileSync, spawn, spawnSync } = require('child_process');
const crypto = require('crypto');
const fs = require('fs');
const net = require('net');
const path = require('path');

const PROJECT = path.join(__dirname, '..');
const COPY = process.env.CAREOS_BUILD_DIR || 'C:/cb'; // shared with build-apk.js, which sets everything up again itself
const CPP = 'C:/cx';
const APP = 'com.careos.app.dev';
const SDK = (process.env.ANDROID_HOME || path.join(process.env.LOCALAPPDATA ?? '', 'Android/Sdk')).replace(/\\/g, '/');
const ADB = path.join(SDK, 'platform-tools/adb');

const stop = (text) => {
  console.error(`\n✖ ${text}`);
  process.exit(1);
};
const say = (text) => console.log(`\n▶ ${text}`);
const read = (file) => fs.readFileSync(file, 'utf8');

function findPhone() {
  const wanted = process.env.ANDROID_SERIAL;
  const lines = execFileSync(ADB, ['devices'], { encoding: 'utf8' }).split(/\r?\n/).slice(1);
  const phones = lines.map((l) => l.trim().split(/\s+/)).filter(([id]) => id && (id === wanted || !id.startsWith('emulator-')));
  const found = wanted ? phones.filter(([id]) => id === wanted) : phones;
  if (!found.length) stop('No phone found. Connect it with a USB cable and turn on USB debugging.');
  if (found.length > 1) stop('More than one phone is connected. Leave only one, or set ANDROID_SERIAL.');
  const [id, state] = found[0];
  if (state !== 'device') stop(`The phone says "${state}". Unlock it and tap Allow on "Allow USB debugging?", then try again.`);
  return id;
}

function build(phone) {
  if (process.platform !== 'win32') stop('This part of the script is for Windows.');
  const adb = (...args) => execFileSync(ADB, ['-s', phone, ...args], { encoding: 'utf8' });
  const env = { ...process.env, CAREOS_DEV_APP: '1', CI: '1' };
  const run = (command, cwd = COPY) => {
    if (spawnSync(command, { cwd, stdio: 'inherit', shell: true, env }).status !== 0) stop(`This step failed: ${command}`);
  };

  say(`Copying the project to ${COPY}`);
  fs.mkdirSync(COPY, { recursive: true });
  for (const folder of ['src', 'assets', 'plugins', 'modules']) {
    // robocopy: up to 7 means it worked
    const { status } = spawnSync('robocopy', [path.join(PROJECT, folder), path.join(COPY, folder), '/MIR', '/NFL', '/NDL', '/NJH', '/NJS', '/NP', '/XD', path.join(PROJECT, 'modules/sos-alarm/android/build')]);
    if (status === null || status > 7) stop(`Could not copy ${folder}`);
  }
  for (const file of ['package.json', 'package-lock.json', 'app.json', 'app.config.js', 'eas.json', 'tsconfig.json', '.env']) {
    fs.copyFileSync(path.join(PROJECT, file), path.join(COPY, file));
  }
  // Same Firebase project, under the name of the dev app: Google's build step refuses a name it does not find here.
  const google = path.join(PROJECT, 'google-services.json');
  if (!fs.existsSync(google)) stop('google-services.json is missing: the app would get no notifications.');
  fs.writeFileSync(path.join(COPY, 'google-services.json'), read(google).replaceAll('"com.careos.app"', `"${APP}"`));

  const stamp = path.join(COPY, 'installed.txt');
  const lock = crypto.createHash('sha256').update(fs.readFileSync(path.join(PROJECT, 'package-lock.json'))).digest('hex');
  if (!fs.existsSync(stamp) || read(stamp) !== lock) {
    say('Installing the packages');
    run('npm ci --include=dev');
    fs.writeFileSync(stamp, lock);
  }

  say('Making the Android project');
  run('npx expo prebuild --platform android --clean --no-install');
  const android = path.join(COPY, 'android');
  fs.writeFileSync(path.join(android, 'local.properties'), `sdk.dir=${SDK}\n`);
  fs.appendFileSync(
    path.join(android, 'app/build.gradle'),
    `\n// Added by scripts/phone.js\nandroid { externalNativeBuild { cmake { buildStagingDirectory = file('${CPP}') } } }\n`,
  );

  say('Building CareOS Dev (about 10 minutes; keep the PC on)');
  const cpu = adb('shell', 'getprop', 'ro.product.cpu.abi').trim();
  run(`.\\gradlew.bat :app:assembleDebug -PreactNativeArchitectures=${cpu} --no-daemon --max-workers=2 --console=plain`, android);

  const apk = path.join(COPY, 'apk', 'CareOS-Dev.apk');
  fs.mkdirSync(path.dirname(apk), { recursive: true });
  fs.copyFileSync(path.join(android, 'app/build/outputs/apk/debug/app-debug.apk'), apk);

  say('Installing it on the phone (if the phone asks, tap Install)');
  const done = spawnSync(ADB, ['-s', phone, 'install', '-r', apk], { stdio: 'inherit' });
  if (done.status !== 0) stop(`Not installed. The app is here: ${apk}. Unlock the phone and run: adb -s ${phone} install -r "${apk}"`);
  console.log('\n✔ CareOS Dev is on the phone. Open it with: npm run phone');
}

const metroRuns = () =>
  fetch('http://localhost:8081/status', { signal: AbortSignal.timeout(3000) })
    .then(async (r) => (await r.text()).includes('running'))
    .catch(() => false);
const answers = (port) =>
  new Promise((done) => {
    const socket = net.connect({ port, host: 'localhost' });
    socket.setTimeout(2000, () => socket.destroy());
    socket.on('connect', () => (done(true), socket.destroy()));
    socket.on('error', () => done(false));
    socket.on('close', () => done(false));
  });

async function open(phone) {
  const adb = (...args) => execFileSync(ADB, ['-s', phone, ...args], { encoding: 'utf8' });
  if (!adb('shell', 'pm', 'list', 'packages', APP).includes(APP)) stop('CareOS Dev is not on this phone yet. Run once: npm run phone:build');
  // "localhost" on the phone is this PC.
  for (const port of [5000, 8081]) adb('reverse', `tcp:${port}`, `tcp:${port}`);
  if (!(await answers(5000))) console.warn('\n! The backend is not running. In another terminal: cd ../../CareOs/server, then npm start');

  let metro = null;
  if (!(await metroRuns())) {
    say('Starting Metro');
    metro = spawn('npx expo start --localhost', { cwd: PROJECT, stdio: 'inherit', shell: true });
    metro.on('exit', (code) => process.exit(code ?? 0));
    for (let i = 0; i < 60 && !(await metroRuns()); i++) await new Promise((next) => setTimeout(next, 1000));
    if (!(await metroRuns())) console.warn('\n! Metro is slow to start. Open CareOS Dev on the phone when it is ready.');
  }
  adb('shell', 'am', 'start', '-n', `${APP}/${APP}.MainActivity`);
  console.log(`\n✔ CareOS Dev is open on the phone.${metro ? ' Keep this window open.' : ''}`);
}

const phone = findPhone();
if (process.argv.includes('--build')) build(phone);
else open(phone).catch((error) => stop(error.message));
