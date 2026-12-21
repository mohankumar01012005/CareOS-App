// A visit for tomorrow at 11:00, saved straight on the test server.
var api = 'http://localhost:5000/api';
function call(method, path, token, body) {
  var headers = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = 'Bearer ' + token;
  var r = method === 'GET' ? http.get(api + path, { headers: headers }) : http.post(api + path, { headers: headers, body: JSON.stringify(body) });
  if (!r.ok) throw new Error(path + ': ' + r.body);
  return json(r.body).data;
}
var token = call('POST', '/auth/login', null, { email: 'asha@e2e.test', password: 'Test1234' }).tokens.accessToken;
var circle = call('GET', '/care-circles', token)[0].id;
var d = new Date(Date.now() + 24 * 60 * 60 * 1000);
var two = function (n) { return (n < 10 ? '0' : '') + n; };
call('POST', '/care-circles/' + circle + '/visits', token, {
  doctorName: 'Dr. Verma',
  place: 'City Hospital',
  date: d.getFullYear() + '-' + two(d.getMonth() + 1) + '-' + two(d.getDate()),
  time: '11:00',
  carry: [{ key: 'REPORTS' }, { text: 'Old X-ray' }],
  questions: [{ text: 'Is the dose right?' }],
});
