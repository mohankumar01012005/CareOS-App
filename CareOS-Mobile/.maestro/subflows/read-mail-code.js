// The last password code "emailed" by the test server, as ${output.mailCode}. Checks it went to ${EMAIL}.
const mail = json(http.get('http://127.0.0.1:5001/mail').body);
if (mail.to !== EMAIL) throw new Error('The email went to ' + mail.to + ', not ' + EMAIL);
if (!mail.code) throw new Error('No code in the email');
output.mailCode = mail.code;
