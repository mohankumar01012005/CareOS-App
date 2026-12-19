// Sita (invited by create-invite.js) already has an account.
const made = http.post('http://127.0.0.1:5000/api/auth/register', {
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ email: 'sita@e2e.test', name: 'Sita Devi', password: 'Test1234' }),
});
if (!made.ok) throw new Error('Account setup failed: ' + made.body);
