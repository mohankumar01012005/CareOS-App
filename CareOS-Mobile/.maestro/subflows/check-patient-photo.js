// Meena (helper) sees the patient's new photo in the family list, and it really opens.
var api = 'http://127.0.0.1:5000';
var login = json(http.post(api + '/api/auth/login', { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: 'meena@e2e.test', password: 'Test1234' }) }).body);
var headers = { Authorization: 'Bearer ' + login.data.tokens.accessToken };
var circle = json(http.get(api + '/api/care-circles', { headers: headers }).body).data[0];
var address = circle.careRecipient && circle.careRecipient.profilePhoto;
if (!address) throw new Error('The family does not get the patient photo');
var photo = http.get(api + address);
if (!photo.ok) throw new Error('The patient photo does not open: ' + photo.status);
