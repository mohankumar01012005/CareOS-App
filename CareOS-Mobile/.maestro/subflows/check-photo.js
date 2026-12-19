// Meena (helper) gets Asha's new photo, and it really opens.
var api = 'http://127.0.0.1:5000';
var login = json(http.post(api + '/api/auth/login', { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: 'meena@e2e.test', password: 'Test1234' }) }).body);
var headers = { Authorization: 'Bearer ' + login.data.tokens.accessToken };
var circle = json(http.get(api + '/api/care-circles', { headers: headers }).body).data[0];
var detail = http.get(api + '/api/care-circles/' + circle.id, { headers: headers }).body;
var address = /\/api\/photos\/[0-9a-f]+/.exec(detail);
if (!address) throw new Error('The family does not get the photo');
var photo = http.get(api + address[0]);
if (!photo.ok) throw new Error('The photo does not open: ' + photo.status);
