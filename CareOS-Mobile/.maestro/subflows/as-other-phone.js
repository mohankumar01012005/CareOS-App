// Asha on another phone works on the test server. ACTION = addTask, editTask (changes "Give lunch"), or
// addMedicine (two, due in about 2 and 3 minutes, so their reminders ring during the test), or planWalk (the gentle
// reminder for the walk, in about 2 minutes).
const api = 'http://127.0.0.1:5000/api';
const headers = { 'Content-Type': 'application/json' };
const read = (r) => {
  if (!r.ok) throw new Error(ACTION + ' failed: ' + r.status + ' ' + r.body);
  return json(r.body).data;
};
headers.Authorization = 'Bearer ' + read(http.post(api + '/auth/login', { headers, body: JSON.stringify({ email: 'asha@e2e.test', password: 'Test1234' }) })).tokens.accessToken;
const circles = read(http.get(api + '/care-circles', { headers }));
const circle = api + '/care-circles/' + (Array.isArray(circles) ? circles : circles.careCircles)[0].id;
const tasks = circle + '/tasks';
const list = read(http.get(tasks + '?limit=100', { headers })).tasks;
const lunch = list.find((t) => t.title === 'Give lunch');
if (ACTION === 'addTask') {
  read(http.post(tasks, { headers, body: JSON.stringify({ title: 'Buy fruit', dueDate: lunch.dueDate, timeSlot: 'anytime', priority: 'HIGH' }) }));
} else if (ACTION === 'addMedicine') {
  [['Telmisartan', 150000], ['Atorvastatin', 210000]].forEach(([name, wait]) => {
    const due = new Date(Date.now() + wait);
    const time = ('0' + due.getHours()).slice(-2) + ':' + ('0' + due.getMinutes()).slice(-2);
    const slot = due.getHours() < 12 ? 'morning' : due.getHours() < 17 ? 'afternoon' : due.getHours() < 20 ? 'evening' : 'night';
    read(http.post(circle + '/medications', { headers, body: JSON.stringify({ name, dosage: '40mg', form: 'tablet', frequency: 'once_daily', schedule: [{ slot, time, doseQuantity: 1 }] }) }));
  });
} else if (ACTION === 'planWalk') {
  const at = new Date(Date.now() + 150000);
  const WALK = ('0' + at.getHours()).slice(-2) + ':' + ('0' + at.getMinutes()).slice(-2);
  const times = { BREAKFAST: null, LUNCH: null, SNACK: null, DINNER: null, WALK, SLEEP: null };
  read(http.request(circle + '/routine/plan', { method: 'PUT', headers, body: JSON.stringify({ times, waterEvery: 0, toiletEvery: 0, waterGoal: 0 }) }));
} else {
  read(http.request(tasks + '/' + lunch.id, { method: 'PATCH', headers, body: JSON.stringify({ title: 'Give soft lunch' }) }));
}
