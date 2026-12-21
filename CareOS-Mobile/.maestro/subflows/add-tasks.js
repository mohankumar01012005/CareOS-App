// Asha plans two tasks for later days: an urgent doctor checkup tomorrow for Meena, and buying fruits (low) in 3 days.
const api = 'http://127.0.0.1:5000/api';
const read = (response) => {
  if (!response.ok) throw new Error('Task setup failed: ' + response.status + ' ' + response.body);
  return json(response.body).data;
};
const headers = { 'Content-Type': 'application/json' };
const login = read(http.post(api + '/auth/login', { headers, body: JSON.stringify({ email: 'asha@e2e.test', password: 'Test1234' }) }));
headers.Authorization = 'Bearer ' + login.tokens.accessToken;
const circles = read(http.get(api + '/care-circles', { headers }));
const circle = (Array.isArray(circles) ? circles : circles.careCircles)[0].id;
const meena = read(http.get(api + '/care-circles/' + circle, { headers })).members.find((m) => m.user && m.user.name === 'Meena Kumari').user.id;
const day = (plus) => {
  const d = new Date();
  d.setDate(d.getDate() + plus);
  const pad = (n) => (n < 10 ? '0' : '') + n;
  return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
};
const tasks = api + '/care-circles/' + circle + '/tasks';
read(http.post(tasks, { headers, body: JSON.stringify({ title: 'Doctor checkup', dueDate: day(1), category: 'APPOINTMENT', priority: 'URGENT', timeSlot: 'morning', assignedTo: meena }) }));
read(http.post(tasks, { headers, body: JSON.stringify({ title: 'Buy fruits', dueDate: day(3), category: 'ERRAND', priority: 'LOW', timeSlot: 'anytime' }) }));
