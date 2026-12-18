// Empties the test database and adds the test family again (scripts/e2e-server.js).
const response = http.post('http://127.0.0.1:5001/reset', { body: '' });
if (response.status !== 200) throw new Error('Test data reset failed: ' + response.status + ' ' + response.body);
