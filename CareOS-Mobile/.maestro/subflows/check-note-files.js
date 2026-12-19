// Asha's phone also gets both files, and the links really open.
var api = 'http://127.0.0.1:5000/api';
var login = json(http.post(api + '/auth/login', { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: 'asha@e2e.test', password: 'Test1234' }) }).body);
var headers = { Authorization: 'Bearer ' + login.data.tokens.accessToken };
var circle = json(http.get(api + '/care-circles', { headers: headers }).body).data[0];
var base = api + '/care-circles/' + circle.id + '/notes';
var note, tries = 0;
do {
  note = json(http.get(base, { headers: headers }).body).data.notes.filter(function (n) { return n.files.length === 2; })[0];
} while (!note && ++tries < 40);
if (!note) throw new Error('The photo and the voice message did not both arrive');
note.files.forEach(function (f) {
  var link = json(http.get(base + '/' + note.id + '/files/' + f.id, { headers: headers }).body).data.url;
  var file = http.get(link.replace('localhost', '127.0.0.1'));
  if (!file.ok) throw new Error(f.kind + ' link does not open: ' + file.status);
  if (f.kind === 'VOICE' && !(f.durationSeconds >= 2)) throw new Error('Voice length is wrong: ' + f.durationSeconds);
});
