// a program with its own String.prototype.localeCompare never gets the one in C (texts of one byte per character always get the builtin one)
const compare = (a, b) => a.localeCompare(b);
if (compare('\u0436', '\u0437') !== -1) throw new Error('before: ' + compare('\u0436', '\u0437'));
String.prototype.localeCompare = function (that) { return this + ' and ' + that; };
if (compare('\u0436', 'b') !== '\u0436 and b') throw new Error('after: ' + compare('\u0436', 'b'));
console.log('ok');
