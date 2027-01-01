// for ... in over texts, numbers and other primitives gives what was put on their prototypes
const same = (got, want, what) => { if (got !== want) throw new Error(`${what}: ${got} instead of ${want}`); };
Number.prototype.half = function () { return this / 2; };
String.prototype.more = 'm';
Boolean.prototype.flag = true;
Symbol.prototype.mark = 1;
BigInt.prototype.big = 2;

function names(x) { const r = []; for (const k in x) r.push(k); return r.join(); }
function ofNumber(x) { let r = ''; for (const k in x) r += k + typeof x[k]; return r; }
function ofText(x) { let sum = 0, rest = ''; for (const k in x) if (k === 'more') rest += x[k]; else sum += +k; return sum + rest; }
function ofFlag(x) { let n = 0; for (const k in x) n += k.length; return n; }
same(ofNumber(5), 'halffunction', 'number');
same(ofNumber(7.5), 'halffunction', 'number with a fraction');
same(ofText('abcd'), '6m', 'text');
same(ofText(''), '0m', 'empty text');
same(ofFlag(true), 4, 'boolean');
same([ 5, 'ab', false, Symbol('x'), 8n, null, undefined ].map(names).join(' '), 'half 0,1,more flag mark big  ', 'all kinds');

const hide = x => new Proxy({ x }, {}).x;
same([ 5, 'ab', false, Symbol('x'), 8n, null, undefined ].map(x => names(hide(x))).join(' '), 'half 0,1,more flag mark big  ', 'unknown values');
console.log('ok');
