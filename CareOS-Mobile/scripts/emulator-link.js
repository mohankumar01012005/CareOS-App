/**
 * "localhost" on an Android emulator is the emulator itself. `adb reverse` links it to the backend on this PC, but
 * the link is gone each time the emulator restarts, and the app then says "Could not reach CareOS".
 * metro.config.js runs this while `expo start` runs: every emulator that connects gets the link by itself.
 *
 * Once per connection only, and never over a link that is already there: tests point port 5000 to another server
 * or take the link away to be "without internet" (see TESTING.md).
 */
const { execFile } = require('child_process');
const path = require('path');

const EVERY = 5000;

function findAdb() {
  const sdk = process.env.ANDROID_HOME || (process.env.LOCALAPPDATA && path.join(process.env.LOCALAPPDATA, 'Android/Sdk'));
  return sdk ? path.join(sdk, 'platform-tools', process.platform === 'win32' ? 'adb.exe' : 'adb') : 'adb';
}

const runAdb = (...args) =>
  new Promise((resolve, reject) => {
    execFile(findAdb(), args, { timeout: 10000, windowsHide: true }, (error, out) => (error ? reject(error) : resolve(out)));
  });

/** The port of a backend on this PC, or null when the app uses another address. */
function localPort(apiUrl) {
  try {
    const url = new URL(apiUrl);
    return ['localhost', '127.0.0.1'].includes(url.hostname) ? url.port || '80' : null;
  } catch {
    return null;
  }
}

/** Links emulators that are new since the last call. `done` remembers the connections; adb numbers each one. */
async function linkNew(port, done, adb = runAdb) {
  const linked = [];
  for (const line of (await adb('devices', '-l')).split(/\r?\n/)) {
    const [, id, connection] = line.match(/^(emulator-\d+)\s+device\s.*transport_id:(\d+)/) ?? [];
    if (!id || done.has(connection)) continue;
    try {
      const links = await adb('-s', id, 'reverse', '--list');
      if (!links.split(/\s+/).includes(`tcp:${port}`)) {
        await adb('-s', id, 'reverse', `tcp:${port}`, `tcp:${port}`);
        linked.push(id);
      }
      done.add(connection);
    } catch {
      // Still starting: the next round tries again.
    }
  }
  return linked;
}

function keepLinked(apiUrl) {
  const port = localPort(apiUrl);
  if (!port) return;
  const done = new Set();
  const round = async () => {
    try {
      for (const id of await linkNew(port, done)) console.log(`✔ ${id} is linked to the backend on this PC (port ${port})`);
    } catch (error) {
      if (error.code === 'ENOENT') return; // no Android tools on this PC
    }
    setTimeout(round, EVERY).unref();
  };
  round();
}

module.exports = { keepLinked, linkNew, localPort };
