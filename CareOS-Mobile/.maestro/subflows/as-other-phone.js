// Asha on another phone works on the test server. ACTION = addTask, or editTask (changes "Give lunch").
const api = 'http://127.0.0.1:5000/api';
const headers = { 'Content-Type': 'application/json' };
const read = (r) => {
  if (!r.ok) throw new Error(ACTION + ' failed: ' + r.status + ' ' + r.body);
  return json(r.body).data;
};
headers.Authorization = 'Bearer ' + read(http.post(api + '/auth/login', { headers, body: JSON.stringify({ email: 'asha@e2e.test', password: 'Test1234' }) })).tokens.accessToken;
const circles = read(http.get(api + '/care-circles', { headers }));
const tasks = api + '/care-circles/' + (Array.isArray(circles) ? circles : circles.careCircles)[0].id + '/tasks';
const list = read(http.get(tasks + '?limit=100', { headers })).tasks;
const lunch = list.find((t) => t.title === 'Give lunch');
if (ACTION === 'addTask') {
  read(http.post(tasks, { headers, body: JSON.stringify({ title: 'Buy fruit', dueDate: lunch.dueDate, timeSlot: 'anytime', priority: 'HIGH' }) }));
} else {
  read(http.request(tasks + '/' + lunch.id, { method: 'PATCH', headers, body: JSON.stringify({ title: 'Give soft lunch' }) }));
}
