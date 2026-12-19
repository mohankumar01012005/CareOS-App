// What the family's side does on the test server, as Asha: ACTION = check (one open SOS from Ramesh), helping, resolve, or send (Asha needs help).
const api = 'http://127.0.0.1:5000/api';
const headers = { 'Content-Type': 'application/json' };
const read = (r) => {
  if (!r.ok) throw new Error(ACTION + ' failed: ' + r.status + ' ' + r.body);
  return json(r.body).data;
};
headers.Authorization = 'Bearer ' + read(http.post(api + '/auth/login', { headers, body: JSON.stringify({ email: 'asha@e2e.test', password: 'Test1234' }) })).tokens.accessToken;
const circles = read(http.get(api + '/care-circles', { headers }));
const sos = api + '/care-circles/' + (Array.isArray(circles) ? circles : circles.careCircles)[0].id + '/sos';
if (ACTION === 'send') {
  read(http.post(sos, { headers, body: JSON.stringify({ location: { latitude: 18.5204, longitude: 73.8567 } }) }));
} else {
  const open = read(http.get(sos, { headers })).alerts;
  if (open.length !== 1 || open[0].sentBy.name !== 'Ramesh Kumar') throw new Error('Expected one SOS from Ramesh: ' + JSON.stringify(open));
  if (ACTION !== 'check') read(http.post(sos + '/' + open[0].id + '/' + ACTION, { headers, body: '{}' }));
}
