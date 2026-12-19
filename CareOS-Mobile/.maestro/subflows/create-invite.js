// Asha invites sita@e2e.test as family, or the number ${PHONE} as helper; the token goes to the flow as ${output.inviteToken}. No email is sent (test server).
const api = 'http://127.0.0.1:5000/api';
const read = (response) => {
  if (!response.ok) throw new Error('Invite setup failed: ' + response.status + ' ' + response.body);
  return json(response.body).data;
};
const headers = { 'Content-Type': 'application/json' };
const login = read(http.post(api + '/auth/login', { headers, body: JSON.stringify({ email: 'asha@e2e.test', password: 'Test1234' }) }));
headers.Authorization = 'Bearer ' + login.tokens.accessToken;
const circles = read(http.get(api + '/care-circles', { headers }));
const list = Array.isArray(circles) ? circles : circles.careCircles;
const invite = read(
  http.post(api + '/care-circles/' + list[0].id + '/invitations', {
    headers,
    body: JSON.stringify(typeof PHONE === 'undefined' ? { email: 'sita@e2e.test', role: 'FAMILY_MEMBER' } : { phone: PHONE, role: 'PAID_CARETAKER' }),
  }),
);
output.inviteToken = invite.token;
