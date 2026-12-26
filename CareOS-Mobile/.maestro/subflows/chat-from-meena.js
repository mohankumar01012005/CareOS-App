// Meena writes three messages to everyone and reads the chat, so the next person to log in has something to hold.
const api = 'http://127.0.0.1:5000/api';
const read = (response) => {
  if (!response.ok) throw new Error('Chat setup failed: ' + response.status + ' ' + response.body);
  return json(response.body).data;
};
const headers = { 'Content-Type': 'application/json' };
const login = read(http.post(api + '/auth/login', { headers, body: JSON.stringify({ email: 'meena@e2e.test', password: 'Test1234' }) }));
headers.Authorization = 'Bearer ' + login.tokens.accessToken;
const circles = read(http.get(api + '/care-circles', { headers }));
const chat = api + '/care-circles/' + (Array.isArray(circles) ? circles : circles.careCircles)[0].id + '/chat/all';
if (typeof SAY !== 'undefined') {
  for (const text of SAY.split('|')) read(http.post(chat + '/messages', { headers, body: JSON.stringify({ text }) }));
}
const { messages } = read(http.get(chat + '/messages', { headers }));
read(http.post(chat + '/read', { headers, body: JSON.stringify({ lastId: messages[0].id }) }));
