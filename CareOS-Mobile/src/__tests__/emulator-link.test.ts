// eslint-disable-next-line @typescript-eslint/no-require-imports
const { linkNew, localPort } = require('../../scripts/emulator-link');

/** A pretend adb: `devices` is what is connected, `links` what each emulator has. */
function pretendAdb(devices: string[], links: Record<string, string[]> = {}) {
  const adb = async (...args: string[]) => {
    if (args[0] === 'devices') return ['List of devices attached', ...devices, ''].join('\r\n');
    const [, id, , what, to] = args;
    if (what === '--list') return (links[id] ?? []).map((l) => `host-1 ${l}`).join('\n');
    (links[id] ??= []).push(`${what} ${to}`);
    return '';
  };
  return { adb, links, devices };
}
const emulator = (connection: number, state = 'device') =>
  `emulator-5554          ${state} product:sdk model:sdk device:emu transport_id:${connection}`;

describe('link from the emulator to the backend on this PC', () => {
  it('is only needed for a backend on this PC', () => {
    expect(localPort('http://localhost:5000')).toBe('5000');
    expect(localPort('https://careos.example')).toBeNull();
    expect(localPort('http://192.168.1.5:5000')).toBeNull();
    expect(localPort(undefined)).toBeNull();
  });

  it('comes back after the emulator restarted', async () => {
    const done = new Set();
    const pc = pretendAdb([emulator(1)]);
    expect(await linkNew('5000', done, pc.adb)).toEqual(['emulator-5554']);
    pc.links['emulator-5554'] = [];
    pc.devices[0] = emulator(2, 'offline');
    expect(await linkNew('5000', done, pc.adb)).toEqual([]);
    pc.devices[0] = emulator(2);
    expect(await linkNew('5000', done, pc.adb)).toEqual(['emulator-5554']);
    expect(pc.links['emulator-5554']).toEqual(['tcp:5000 tcp:5000']);
  });

  it('leaves the links of the tests alone', async () => {
    const other = pretendAdb([emulator(1)], { 'emulator-5554': ['tcp:5000 tcp:5010'] });
    const done = new Set();
    expect(await linkNew('5000', done, other.adb)).toEqual([]);
    other.links['emulator-5554'] = []; // "without internet"
    expect(await linkNew('5000', done, other.adb)).toEqual([]);
  });

  it('does not touch real phones', async () => {
    const phone = pretendAdb(['R58M123          device product:a model:b device:c transport_id:3']);
    expect(await linkNew('5000', new Set(), phone.adb)).toEqual([]);
  });
});
