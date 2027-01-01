// what the program puts on the language's objects keeps its type where only a name made at runtime finds it
class Point { constructor(x) { this.x = x; } get twice() { return this.x * 2; } }
Math.helper = new Point(4);
Math.other = new Point(5);
Object.prototype.shared = new Point(6);
globalThis.onIt = new Point(7);
const n = process.argv.length, unknown = JSON.parse(n > 1 ? '{"a":{"own":1}}' : '{}');
const seen = [], see = (name, v) => { seen.push(name + ' ' + typeof v + ' ' + (v && v.x) + ' ' + (v && v.twice)); };
see('Math', Math[[ 'x', 'y', 'helper', 'other' ][n]]);
see('unknown', unknown.a[[ 'x', 'y', 'shared' ][n]]);
see('global', globalThis[[ 'x', 'y', 'onIt' ][n]]);
for (const key in unknown.a) see(key, unknown.a[key]);
for (const key in Math) see(key, Math[key]);
const sum = (o, name) => { const p = o[name]; return p.x + p.twice; };
seen.push([ sum(Math, 'help' + [ 'x', 'y', 'er' ][n]), sum(unknown.a, 'share' + [ 'x', 'y', 'd' ][n]) ].join());
const got = seen.join(', '), want = 'Math object 4 8, unknown object 6 12, global object 7 14, own number undefined undefined, shared object 6 12, helper object 4 8, other object 5 10, shared object 6 12, 12,18';
if (got !== want) throw new Error('got      ' + got + '\nexpected ' + want);
console.log('ok');
