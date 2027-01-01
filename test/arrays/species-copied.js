// What arrays nothing is known about make, when another object's field is copied onto what they inherit from. The program
// has that name neither as a text nor in an assignment.
const hide = x => new Proxy({ x }, {}).x;
class Deep extends Array {}
const list = hide([ 3, 1, [ 2 ] ]), above = hide(Array.prototype);
const kind = x => { const p = Object.getPrototypeOf(x); return p === Deep.prototype ? 'D' : p === Array.prototype ? 'A' : '?'; };
const made = () => kind(list.map(x => x)) + kind(list.filter(x => x)) + kind(list.slice(1)) + kind(list.concat(1)) + kind(list.splice(9)) + kind(list.flat()) + kind(list.flatMap(x => x));

const said = [ made(), made() ];
Object.assign(above, hide({ constructor: Deep }));
said.push(made(), made());
Object.assign(above, hide({ constructor: Array }));
said.push(made(), made());

const want = 'AAAAAAA AAAAAAA DDDDDDD DDDDDDD AAAAAAA AAAAAAA';
if (said.join(' ') !== want) throw new Error(`${said.join(' ')} instead of ${want}`);
console.log('ok');
