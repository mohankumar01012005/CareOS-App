/**
 * Local test server for the Maestro end-to-end tests (.maestro/).
 *
 * Starts the CareOS backend on port 5000 with its own throwaway database (`careos_e2e`, never the
 * real one), fills it with one test family, prints READY, and deletes the database again when
 * stopped (Ctrl+C). Each Maestro flow first calls POST http://localhost:5001/reset (this PC only),
 * which empties the database and adds the test family again, so every test starts the same. Uses the backend's own .env for the database connection; nothing is sent to
 * phones (push is pointed at a dead address) and files use mock storage.
 *
 *   npm run e2e:server            (backend expected at ../../CareOs/server)
 *   node scripts/e2e-server.js <path-to-CareOs/server>
 *
 * Calls (see TESTING.md): E2E_LIVEKIT_URL=ws://<address of this PC>:7880 with `livekit-server --dev` running, or E2E_LIVEKIT_URL=real. E2E_PUSH=emulator-5554
 * hands every push to CareOS Dev on that emulator, the way Firebase does (Expo and Google are left out). E2E_PORT when something else already uses port 5000.
 *
 * Test family "Papa care", patient Ramesh Kumar (Diabetes, High BP, allergic to Penicillin):
 *   Asha Devi    asha@e2e.test    Main caretaker (phone 9876543210)
 *   Meena Kumari meena@e2e.test   Helper
 *   Priya Sharma doctor@e2e.test  Doctor
 *   Ravi Kumar   ravi@e2e.test    Family
 *   Ramesh Kumar papa@e2e.test    The patient (own Home "My day")
 * All passwords: Test1234
 */
const path = require('path');
const fs = require('fs');

const server = path.resolve(process.argv[2] || path.join(__dirname, '..', '..', '..', 'CareOs', 'server'));
if (!fs.existsSync(path.join(server, 'server.js'))) {
  console.error(`CareOS backend not found at ${server}. Pass its folder: node scripts/e2e-server.js <path>`);
  process.exit(1);
}
process.chdir(server);
const req = require('module').createRequire(path.join(server, 'x.js'));
const env = req('dotenv').parse(fs.readFileSync(path.join(server, '.env')));
const url = new URL(env.MONGO_URI);
url.pathname = '/careos_e2e';
Object.assign(process.env, {
  MONGO_URI: url.href,
  EXPO_PUSH_URL: process.env.E2E_PUSH ? 'http://127.0.0.1:5001/push' : 'http://127.0.0.1:9',
  // The real call server only when asked for: E2E_LIVEKIT_URL=real takes the values of the backend's .env.
  LIVEKIT_URL: process.env.E2E_LIVEKIT_URL ?? '',
  LIVEKIT_API_KEY: 'devkey',
  LIVEKIT_API_SECRET: 'secret',
  ...(process.env.E2E_LIVEKIT_URL === 'real' && { LIVEKIT_URL: env.LIVEKIT_URL, LIVEKIT_API_KEY: env.LIVEKIT_API_KEY, LIVEKIT_API_SECRET: env.LIVEKIT_API_SECRET }),
  // Emails go to the small mail server below and no further. The last one can be read at GET http://localhost:5001/mail
  WEB_APP_URL: 'http://localhost:5173',
  USE_MOCK_S3: 'true',
  // Uploaded files stay in this program's memory and are served from here, so photos and voice messages really open.
  MOCK_S3_URL: 'http://localhost:5000/mock-files',
  SMTP_HOST: '127.0.0.1',
  SMTP_PORT: '5002',
  SMTP_USER: 'test',
  SMTP_PASS: 'test',
  // Phone login: texts are not sent, the last one can be read at GET http://localhost:5001/sms
  MSG91_AUTH_KEY: 'e2e',
  MSG91_OTP_TEMPLATE_ID: 'e2e',
  MSG91_REMINDER_TEMPLATE_ID: 'e2e-reminder',
  MSG91_SMS_URL: 'http://127.0.0.1:5001/sms',
});

const mongoose = req('mongoose');
const app = req('./server');
const PORT = Number(process.env.E2E_PORT) || 5000;
const RESET_PORT = 5001;
const PASSWORD = 'Test1234';

async function call(method, route, token, body) {
  const res = await fetch(`http://localhost:${PORT}/api${route}`, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token && { Authorization: `Bearer ${token}` }) },
    body: body && JSON.stringify(body),
  });
  const json = await res.json();
  if (!res.ok) throw new Error(`${method} ${route}: ${JSON.stringify(json)}`);
  return json.data;
}

/** What Expo and Firebase do with a push, but only for the one emulator. An urgent push may start the closed app for a moment. */
const DEV_APP = 'com.careos.app.dev';
function pushToEmulator(message) {
  const adb = (command) =>
    require('child_process').execFile('adb', ['-s', process.env.E2E_PUSH, 'shell', command], { timeout: 40_000 }, (error) => error && console.error('Push:', error.message.slice(0, 200)));
  const quoted = (text) => `'${String(text ?? '').replaceAll("'", "'\\''")}'`;
  console.log(new Date().toISOString(), 'push', message.data?.type, 'to', message.to);
  adb(
    (message.priority === 'high' ? `cmd deviceidle tempwhitelist -d 10000 ${DEV_APP} >/dev/null; ` : '') +
      `run-as ${DEV_APP} am broadcast --user 0 -a com.google.android.c2dm.intent.RECEIVE -n ${DEV_APP}/com.google.firebase.iid.FirebaseInstanceIdReceiver` +
      ` --es google.message_id ${Date.now()}${Math.random()} --es google.delivered_priority ${message.priority ?? 'normal'} --es title ${quoted(message.title)} --es message ${quoted(message.body)}` +
      ` --es channelId ${quoted(message.channelId ?? 'default')} --es body ${quoted(JSON.stringify(message.data ?? {}))}`,
  );
}

/** Takes every email the backend sends and keeps who it was for and the 6-digit code in it, if any. */
let lastMail = { to: null, code: null };
const mailServer = require('net').createServer((socket) => {
  let buffer = '';
  let inData = false;
  let to = null;
  const reply = (line) => socket.write(line + '\r\n');
  socket.on('error', () => {});
  reply('220 test');
  socket.on('data', (chunk) => {
    buffer += chunk;
    for (;;) {
      const end = buffer.indexOf(inData ? '\r\n.\r\n' : '\r\n');
      if (end < 0) return;
      const part = buffer.slice(0, end);
      buffer = buffer.slice(end + (inData ? 5 : 2));
      if (inData) {
        inData = false;
        lastMail = { to, code: mailCode(part) };
        reply('250 ok');
      } else if (/^EHLO/i.test(part)) socket.write('250-test\r\n250 AUTH PLAIN\r\n');
      else if (/^AUTH/i.test(part)) reply('235 ok');
      else if (/^RCPT/i.test(part)) {
        to = /<(.+)>/.exec(part)?.[1] ?? null;
        reply('250 ok');
      } else if (/^DATA/i.test(part)) {
        inData = true;
        reply('354 go');
      } else if (/^QUIT/i.test(part)) socket.end('221 bye\r\n');
      else reply('250 ok');
    }
  });
});
/** The code stands alone on a line of the plain text, which is the first part of the email. */
function mailCode(mail) {
  const [, encoding, body] = /Content-Transfer-Encoding: (\S+)[\s\S]*?\r\n\r\n([\s\S]*?)(?=\r\n--|$)/.exec(mail) ?? [];
  if (!body) return null;
  const text = /base64/i.test(encoding) ? Buffer.from(body, 'base64').toString('utf8') : body.replace(/=\r\n/g, '');
  return /^\d{6}(?=\r?$)/m.exec(text)?.[0] ?? null;
}

const pad = (n) => String(n).padStart(2, '0');

async function seed() {
  const main = (await call('POST', '/auth/register', null, { name: 'Asha Devi', email: 'asha@e2e.test', password: PASSWORD })).tokens.accessToken;
  await call('PATCH', '/auth/me', main, { phone: '9876543210' });
  const circle = (
    await call('POST', '/care-circles', main, {
      name: 'Papa care',
      recipient: {
        fullName: 'Ramesh Kumar',
        dateOfBirth: '1952-01-01',
        bloodGroup: 'B+',
        knownConditions: ['Diabetes', 'High BP'],
        allergies: ['Penicillin'],
      },
    })
  ).careCircle.id;

  const join = async (email, name, role) => {
    const invite = await call('POST', `/care-circles/${circle}/invitations`, main, { email, role });
    return (await call('POST', `/invitations/${invite.token}/accept-and-register`, null, { name, password: PASSWORD })).user.id;
  };
  const helperId = await join('meena@e2e.test', 'Meena Kumari', 'PAID_CARETAKER');
  await join('doctor@e2e.test', 'Priya Sharma', 'PAID_DOCTOR');
  const raviId = await join('ravi@e2e.test', 'Ravi Kumar', 'FAMILY_MEMBER');
  // The patient's own phone: invites cannot be for a patient, so join as family, then the main caretaker changes the role.
  const papaId = await join('papa@e2e.test', 'Ramesh Kumar', 'FAMILY_MEMBER');
  const papa = (await call('GET', `/care-circles/${circle}`, main)).members.find((m) => m.user?.id === papaId);
  await call('PATCH', `/care-circles/${circle}/members/${papa.id}`, main, { role: 'CARE_RECEIVER' });

  // One medicine due now (this quarter hour) and one late at night, so "Give now" and "At 10:30 PM" both show.
  const now = new Date();
  const hour = now.getHours();
  const slot = hour < 12 ? 'morning' : hour < 17 ? 'afternoon' : hour < 20 ? 'evening' : 'night';
  const nowTime = `${pad(hour)}:${pad(Math.floor(now.getMinutes() / 15) * 15)}`;
  const today = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
  const meds = `/care-circles/${circle}/medications`;
  await call('POST', meds, main, { name: 'Metformin', dosage: '500mg', form: 'tablet', frequency: 'once_daily', foodTiming: 'after_meal', schedule: [{ slot, time: nowTime, doseQuantity: 1 }], stock: { tracked: true, currentQuantity: 30, lowStockThreshold: 5 } });
  await call('POST', meds, main, { name: 'Amlodipine', dosage: '5mg', form: 'tablet', frequency: 'once_daily', schedule: [{ slot: 'night', time: '23:45', doseQuantity: 1 }] });

  const tasks = `/care-circles/${circle}/tasks`;
  await call('POST', tasks, main, { title: 'Give lunch', dueDate: today, category: 'MEALS', timeSlot: 'anytime', assignedTo: helperId });
  await call('POST', tasks, main, { title: 'Evening walk', dueDate: today, category: 'MOBILITY', exactTime: '23:30' });
  await call('POST', tasks, main, { title: 'Pay electricity bill', dueDate: today, category: 'ERRAND', assignedTo: raviId });

  const health = `/care-circles/${circle}/health`;
  await call('POST', `${health}/vitals`, main, { vitalType: 'BLOOD_PRESSURE', measurements: { systolic: 128, diastolic: 82 }, recordedAt: new Date(Date.now() - 2 * 864e5).toISOString() });
  await call('POST', `${health}/vitals`, main, { vitalType: 'BLOOD_PRESSURE', measurements: { systolic: 172, diastolic: 104 } });
  await call('POST', `${health}/vitals`, main, { vitalType: 'OXYGEN_SATURATION', measurements: { spO2: 97 } });
  for (const [days, sugarLevel] of [[6, 118], [5, 126], [4, 112], [2, 134], [1, 121], [0, 116]])
    await call('POST', `${health}/vitals`, main, { vitalType: 'BLOOD_SUGAR', measurements: { sugarLevel, mealContext: 'RANDOM' }, recordedAt: new Date(Date.now() - days * 864e5 - 36e5).toISOString() });
  await call('POST', `${health}/symptoms`, main, { symptomCategory: 'DIZZINESS', symptomName: 'Dizziness', severity: 'MODERATE', onsetTime: new Date(Date.now() - 3 * 36e5).toISOString() });
  await call('POST', `/care-circles/${circle}/notes`, main, { content: 'Felt dizzy after lunch, rested for an hour.', category: 'HANDOVER', shift: 'evening', urgency: 'URGENT' });
}

/** Connect; if this PC's DNS cannot look up the database address, retry once via public DNS. */
async function connect() {
  try {
    await mongoose.connect(url.href);
  } catch (error) {
    if (!['ESERVFAIL', 'ETIMEOUT', 'ECONNREFUSED'].includes(error.code) || !/^query/.test(error.syscall ?? '')) throw error;
    console.warn('This PC could not look up the database address (DNS). Retrying with public DNS (8.8.8.8, 1.1.1.1)…');
    require('dns').setServers(['8.8.8.8', '1.1.1.1']);
    await mongoose.connect(url.href);
  }
}

(async () => {
  await connect();
  if (mongoose.connection.db.databaseName !== 'careos_e2e') throw new Error('Refusing to use a database other than careos_e2e');
  const reset = async () => {
    await mongoose.connection.dropDatabase();
    await seed();
  };
  const listener = await new Promise((resolve) => {
    // Slow or failed requests are shown here, to tell a slow database from an app problem.
    const l = require('http').createServer((request, response) => {
      const started = Date.now();
      response.on('close', () => {
        const ms = Date.now() - started;
        if (ms > 5000 || response.statusCode >= 500 || !response.writableFinished) {
          console.log(new Date().toISOString(), request.method, request.url, response.writableFinished ? response.statusCode : 'cancelled', ms + ' ms');
        }
      });
      if (request.url.startsWith('/mock-files/')) {
        const { mockFiles } = req('./src/utils/s3.util');
        const key = request.url.slice('/mock-files/'.length);
        // Chat files: the phone sends them straight to the storage, which is this program.
        if (request.method === 'PUT') {
          const parts = [];
          request.on('data', (part) => parts.push(part));
          request.on('end', () => {
            mockFiles.set(key, { buffer: Buffer.concat(parts), contentType: request.headers['content-type'] });
            response.writeHead(200).end();
          });
          return undefined;
        }
        const file = mockFiles.get(key);
        if (!file) return response.writeHead(404).end();
        return response.writeHead(200, { 'Content-Type': file.contentType, 'Content-Length': file.buffer.length }).end(file.buffer);
      }
      app(request, response);
    }).listen(PORT, () => resolve(l));
    for (const event of ['disconnected', 'reconnected', 'error']) {
      mongoose.connection.on(event, () => console.log(new Date().toISOString(), 'database', event));
    }
  });
  await new Promise((resolve, reject) => mailServer.on('error', reject).listen(5002, '127.0.0.1', resolve));
  await mongoose.connection.dropDatabase();
  await seed();

  // Test-only reset switch, reachable from this PC only.
  let busy = Promise.resolve();
  let lastSms = '{}';
  const resetServer = require('http').createServer((request, response) => {
    if (request.url === '/sms') {
      const answer = (text) => response.writeHead(200, { 'Content-Type': 'application/json' }).end(text);
      if (request.method === 'GET') return answer(lastSms);
      let text = '';
      request.on('data', (chunk) => (text += chunk));
      request.on('end', () => {
        lastSms = JSON.stringify(JSON.parse(text).recipients[0]);
        answer('{"type":"success"}');
      });
      return;
    }
    if (request.method === 'POST' && request.url === '/push') {
      let text = '';
      request.on('data', (chunk) => (text += chunk));
      request.on('end', () => {
        const messages = [JSON.parse(text)].flat();
        messages.forEach(pushToEmulator);
        response.writeHead(200, { 'Content-Type': 'application/json' }).end(JSON.stringify({ data: messages.map(() => ({ status: 'ok' })) }));
      });
      return;
    }
    if (request.method === 'GET' && request.url === '/mail') {
      response.writeHead(200, { 'Content-Type': 'application/json' }).end(JSON.stringify(lastMail));
      return;
    }
    if (request.method !== 'POST' || request.url !== '/reset') {
      response.writeHead(404).end();
      return;
    }
    busy = busy.then(reset).then(
      () => response.writeHead(200, { 'Content-Type': 'application/json' }).end('{"ok":true}'),
      (error) => {
        console.error(error);
        response.writeHead(500).end(String(error));
      },
    );
  });
  await new Promise((resolve) => resetServer.listen(RESET_PORT, '127.0.0.1', resolve));
  console.log(`READY on http://localhost:${PORT} (database careos_e2e). Press Ctrl+C to stop and delete it.`);

  let stopping = false;
  const stop = async () => {
    if (stopping) return;
    stopping = true;
    listener.close();
    resetServer.close();
    mailServer.close();
    await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
    process.exit(0);
  };
  process.on('SIGINT', stop);
  process.on('SIGTERM', stop);
})().catch(async (error) => {
  console.error(error);
  try {
    await mongoose.connection.dropDatabase();
  } catch {}
  process.exit(1);
});
