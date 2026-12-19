// The last login code "sent" by SMS on the test server, as ${output.smsCode}. Checks it went to ${PHONE}.
const sms = json(http.get('http://127.0.0.1:5001/sms').body);
if (sms.mobiles !== PHONE) throw new Error('The SMS went to ' + sms.mobiles + ', not ' + PHONE);
output.smsCode = sms.otp;
