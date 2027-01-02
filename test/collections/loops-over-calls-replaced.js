// parts of the protocol that are replaced while the program runs, against the same steps by hand
const hide = x => new Proxy({ x }, {}).x;
const text = v => Array.isArray(v) ? '[' + v.map(text).join() + ']' : String(v);
const isObject = x => x !== null && (typeof x === 'object' || typeof x === 'function');
function byHand(x, how, body) {
  const of = x[how](), it = of[Symbol.iterator]();
  if (!isObject(it)) throw new TypeError('no iterator');
  const next = it.next;
  while (true) {
    const r = next.call(it);
    if (!isObject(r)) throw new TypeError('no result');
    if (r.done) return 'end';
    if (!body(r.value)) continue;
    const back = it.return;
    if (back != null && !isObject(back.call(it))) throw new TypeError('no result');
    return 'left';
  }
}
const loops = {
  keys(x, body) { for (const v of x.keys()) if (body(v)) return 'left'; return 'end'; },
  values(x, body) { for (const v of x.values()) if (body(v)) return 'left'; return 'end'; },
  entries(x, body) { for (const v of x.entries()) if (body(v)) return 'left'; return 'end'; },
};
const things = { list: [ 1, , 'x', 0 ], map: new Map([ [ 0, 1 ], [ 'k', 0 ] ]), set: new Set([ 0, 's' ]), 'empty list': [], 'empty map': new Map(), bytes: new Uint8Array([ 4, 0 ]) };
let calls = [], checked = 0;
const run = (f, x, leave) => {
  const seen = [];
  let end;
  calls = [];
  try { end = f(hide(x), v => { seen.push(text(v)); return seen.length === leave; }); } catch (e) { end = e.constructor.name; }
  return `${seen.join(' ')} ${end} ${calls.join()}`;
};
const check = title => {
  for (const name in things) for (const how in loops) for (let leave = 0; leave < 2; leave++) {
    const got = run(loops[how], things[name], leave), want = run((x, body) => byHand(x, how, body), things[name], leave);
    if (got !== want) throw new Error(`${title}, ${how} of ${name}${leave ? ', left' : ''}: ${got}\n  by hand: ${want}`);
    checked++;
  }
};
// puts something in the place of one part, checks, and puts back what was there
const replaced = (title, o, key, make) => {
  const was = Object.getOwnPropertyDescriptor(o, key);
  make(was?.value);
  check(title);
  if (was) Object.defineProperty(o, key, was); else delete o[key];
  check(title + ', back');
};
const data = (o, key, value) => Object.defineProperty(o, key, { value, configurable: true, writable: true });

const iterators = Object.getPrototypeOf(Object.getPrototypeOf([].values()));
const of = { list: Object.getPrototypeOf([].values()), map: Object.getPrototypeOf(new Map().keys()), set: Object.getPrototypeOf(new Set().keys()) };
check('before');
for (const k in of) {
  replaced(`next of ${k}`, of[k], 'next', was => { of[k].next = function () { calls.push('next'); return was.call(this); }; });
  replaced(`another next of ${k}`, of[k], 'next', () => data(of[k], 'next', function () { this.n = (this.n ?? 0) + 1; return { done: this.n > 2, value: this.n }; }));
  replaced(`no next of ${k}`, of[k], 'next', () => { of[k].next = undefined; });
  replaced(`return of ${k}`, of[k], 'return', () => { of[k].return = () => { calls.push('return'); return {}; }; });
  replaced(`iterator of those of ${k}`, of[k], Symbol.iterator, () => data(of[k], Symbol.iterator, function () { calls.push('iterator'); return [ 7, 8 ][Symbol.iterator](); }));
  replaced(`getter for the iterator of those of ${k}`, of[k], Symbol.iterator, () => Object.defineProperty(of[k], Symbol.iterator, { get() { calls.push('get'); return function () { return this; }; }, configurable: true }));
}
replaced('iterator of all', iterators, Symbol.iterator, () => data(iterators, Symbol.iterator, function () { calls.push('iterator'); return this; }));
replaced('return of all', iterators, 'return', () => { iterators.return = function () { calls.push('return'); return {}; }; });
replaced('return of every object', Object.prototype, 'return', () => data(Object.prototype, 'return', function () { calls.push('return'); return {}; }));
replaced('number from return', iterators, 'return', () => { iterators.return = () => 1; });
for (const [ name, proto ] of [ [ 'Array', Array.prototype ], [ 'Map', Map.prototype ], [ 'Set', Set.prototype ] ]) for (const k of [ 'keys', 'values', 'entries' ]) {
  replaced(`${name} ${k}`, proto, k, was => { proto[k] = function () { calls.push(k); return was.call(this); }; });
  replaced(`a list from ${name} ${k}`, proto, k, () => { proto[k] = () => [ 'mine', 1 ]; });
  replaced(`no ${name} ${k}`, proto, k, () => { proto[k] = null; });
  replaced(`getter for ${name} ${k}`, proto, k, was => Object.defineProperty(proto, k, { get() { calls.push('get'); return was; }, configurable: true }));
  const other = k === 'keys' ? 'values' : 'keys';
  replaced(`${name} ${other} for ${k}`, proto, k, () => { proto[k] = proto[other]; });
}
// another prototype for the iterators
for (const k in of) {
  Object.setPrototypeOf(of[k], { [Symbol.iterator]() { calls.push('moved'); return [ 'moved', 1 ].values(); } });
  check(`moved iterators of ${k}`);
  Object.setPrototypeOf(of[k], null);
  check(`iterators of ${k} alone`);
  Object.setPrototypeOf(of[k], iterators);
  check(`iterators of ${k} back`);
}
// what is deleted for good
delete of.map.next;
check('next deleted');
delete iterators[Symbol.iterator];
check('iterator deleted');
delete Array.prototype.keys;
check('keys deleted');
if (checked !== 36 * 147) throw new Error('checked ' + checked);
console.log('ok');
