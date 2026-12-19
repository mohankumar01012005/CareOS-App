// After offline.yaml: the test server must have each entry exactly once, under the name of ${EMAIL}.
const api = 'http://127.0.0.1:5000/api';
const login = http.post(api + '/auth/login', {
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ email: EMAIL, password: 'Test1234' }),
});
if (!login.ok) throw new Error('Login failed: ' + login.status + ' ' + login.body);
const data = json(login.body).data;
const get = (path) => {
  const response = http.get(api + path, { headers: { Authorization: 'Bearer ' + data.tokens.accessToken } });
  if (!response.ok) throw new Error(path + ': ' + response.status + ' ' + response.body);
  return json(response.body).data;
};
const circle = '/care-circles/' + get('/care-circles')[0].id;

const notes = get(circle + '/notes').notes.filter((n) => n.content === 'Written without internet');
if (notes.length !== 1) throw new Error('Expected the note once, found ' + notes.length);
if (notes[0].urgency !== 'URGENT') throw new Error('The note is not urgent');

const medicine = get(circle + '/medications').medications.find((m) => m.name === 'Metformin');
if (medicine.stock.currentQuantity !== 29) throw new Error('Expected 29 tablets left, found ' + medicine.stock.currentQuantity);

const task = get(circle + '/tasks').tasks.find((t) => t.title === 'Give lunch');
if (task.status !== 'COMPLETED') throw new Error('The task is ' + task.status);
