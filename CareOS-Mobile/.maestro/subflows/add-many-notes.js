// Asha writes 25 short notes, "Round 01" (oldest) to "Round 25" (newest), so the Notes list needs "Show more".
const api = 'http://127.0.0.1:5000/api';
const read = (response) => {
  if (!response.ok) throw new Error('Note setup failed: ' + response.status + ' ' + response.body);
  return json(response.body).data;
};
const headers = { 'Content-Type': 'application/json' };
const login = read(http.post(api + '/auth/login', { headers, body: JSON.stringify({ email: 'asha@e2e.test', password: 'Test1234' }) }));
headers.Authorization = 'Bearer ' + login.tokens.accessToken;
const circles = read(http.get(api + '/care-circles', { headers }));
const circle = (Array.isArray(circles) ? circles : circles.careCircles)[0].id;
for (let i = 1; i <= 25; i++) {
  const content = 'Round ' + (i < 10 ? '0' : '') + i + ': checked on Papa';
  read(http.post(api + '/care-circles/' + circle + '/notes', { headers, body: JSON.stringify({ content, category: 'GENERAL', urgency: 'NORMAL' }) }));
}
