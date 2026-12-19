// Logs in as ${EMAIL} on the test server and checks that the agreement to the terms was saved with the account.
const response = http.post('http://127.0.0.1:5000/api/auth/login', {
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ email: EMAIL, password: 'Test1234' }),
});
if (!response.ok) throw new Error('Login failed: ' + response.status + ' ' + response.body);
const user = json(response.body).data.user;
if (!/^\d{4}-\d{2}-\d{2}$/.test(user.termsVersion || '') || !user.termsAcceptedAt) {
  throw new Error('Agreement to the terms was not saved: ' + response.body);
}
