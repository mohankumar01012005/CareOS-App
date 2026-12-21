// Today as the calendar in the app names it, e.g. "19 Dec 2026".
var d = new Date();
var months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
output.today = d.getDate() + ' ' + months[d.getMonth()] + ' ' + d.getFullYear();
