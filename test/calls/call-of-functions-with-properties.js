// f.call(...) where nobody knows f and functions have properties
const run = process.argv.length > 0;
let count = 0;
const is = (what, got, want) => {
  count++;
  if (!Object.is(got, want)) throw new Error(what + ': got ' + String(got) + ', want ' + String(want));
};
const err = f => { try { return String(f()); } catch (e) { return e.constructor.name; } };
const show = (self, all) => (self === undefined ? 'none' : typeof self) + ':' + [ ...all ].join();
const call0 = f => f.call(), call1 = (f, t) => f.call(t), call2 = (f, t, a) => f.call(t, a), call3 = (f, t, a, b) => f.call(t, a, b),
  call5 = (f, t, a, b, c, d) => f.call(t, a, b, c, d), call7 = (f, t, a, b, c, d, e, g) => f.call(t, a, b, c, d, e, g);
const all = (what, f, self, want) => {
  is(what + ' 0', call0(f), want(undefined, []));
  is(what + ' 1', call1(f, self), want(self, []));
  is(what + ' 2', call2(f, self, 1), want(self, [ 1 ]));
  is(what + ' 3', call3(f, self, 1, 2), want(self, [ 1, 2 ]));
  is(what + ' 5', call5(f, self, 1, 2, 3, 4), want(self, [ 1, 2, 3, 4 ]));
  is(what + ' 7', call7(f, self, 1, 2, 3, 4, 5, 6), want(self, [ 1, 2, 3, 4, 5, 6 ]));
};

const kept = {}, seen = 'kept';
const kinds = [
  [ 'function', () => function (a, b) { 'use strict'; return show(this, arguments); }, show ],
  [ 'rest', () => (function () { 'use strict'; return function (...x) { return show(this, x); }; })(), show ],
  [ 'arrow', () => (...x) => show(kept, x), (self, x) => show(kept, x) ],
  [ 'method', () => ({ m(a, b, c, d, e, f) { 'use strict'; return show(this, [ a, b, c, d, e, f ].slice(0, arguments.length)); } }).m, show ],
  [ 'bound', () => function () { 'use strict'; return show(this, arguments); }.bind(seen, 'first'), (self, x) => show(seen, [ 'first', ...x ]) ],
  [ 'proxy', () => new Proxy(function () { 'use strict'; return show(this, arguments); }, {}), show ],
  [ 'proxy with trap', () => new Proxy(function () {}, { apply: (f, self, x) => 'trap ' + show(self, x) }), (self, x) => 'trap ' + show(self, x) ],
  [ 'builtin', () => Math.max, (self, x) => Math.max(...x) ],
  [ 'own call', () => Object.assign(function () {}, { call: (...x) => 'own ' + x.length }), (self, x) => 'own ' + (self === undefined ? 0 : x.length + 1) ],
  [ 'inherited call', () => Object.setPrototypeOf(function () {}, { call(...x) { return 'up ' + x.length; } }), (self, x) => 'up ' + (self === undefined ? 0 : x.length + 1) ],
  [ 'not a function', () => ({ call(...x) { return 'object ' + x.length; } }), (self, x) => 'object ' + (self === undefined ? 0 : x.length + 1) ],
  [ 'borrowed', () => ({ call: Function.prototype.call }), null ],
  [ 'call itself', () => Function.prototype.call, null ]
];
for (let round = 0; round < 4; round++) for (const [ name, make, want ] of kinds) for (const more of [ false, true ]) {
  const f = run ? make() : kinds;
  if (more) f.more = round;
  if (want) for (const self of [ kept, 5, 'text', null ]) all(name + (more ? ' with a property' : ''), f, self, want);
    else is(name, err(() => call1(f, undefined)) + err(() => call3(f, 1, 2, 3)), 'TypeErrorTypeError');
}

// what this becomes
{
  const sloppy = Function('return typeof this + (this === globalThis)'), strict = Function('"use strict"; return typeof this');
  sloppy.more = strict.more = 1;
  is('this', [ undefined, null, 1, 'a', true ].map(x => call1(sloppy, x)).join(), 'objecttrue,objecttrue,objectfalse,objectfalse,objectfalse');
  is('strict this', [ undefined, null, 1, 'a', true ].map(x => call1(strict, x)).join(), 'undefined,object,number,string,boolean');
}

// bases called the old way
{
  function Base(a, b) { this.a = a; this.b = b; this.n = arguments.length; }
  Base.extra = 1;
  Base.prototype.sum = function () { return this.a + this.b; };
  function Extended(base) {
    function Made(a, b, c) { base.call(this, a, b); this.c = c; }
    Made.prototype = Object.create(base.prototype, { constructor: { value: Made } });
    Made.up = base;
    return Made;
  }
  let All = Base;
  for (let i = 0; i < 5; i++) {
    All = Extended(All);
    for (let k = 0; k < 20; k++) {
      const x = new All(k, 2, 3);
      is('sum', x.sum(), k + 2);
      is('fields', JSON.stringify(x), `{"a":${k},"b":2,"n":2,"c":3}`);
      is('chain', x instanceof Base && x instanceof All && All.up.prototype.isPrototypeOf(x), true);
    }
  }
}

// not callable, and what comes back or is thrown
{
  class Class { static made = 1; }
  is('class', err(() => call1(Class, {})), 'TypeError');
  for (const x of [ null, undefined, 1, 'a', {}, [], Symbol() ]) is('nothing to call', err(() => call2(x, 1, 2)), 'TypeError');
  const throws = Object.assign(() => { throw new RangeError('own'); }, { more: 1 });
  is('throws', err(() => call1(throws)), 'RangeError');
  const later = Object.assign(async function (x) { return this.y + x; }, { more: 1 }), steps = Object.assign(function* (x) { yield this.y; yield x; }, { more: 1 });
  is('steps', [ ...call2(steps, { y: 1 }, 2) ].join(), '1,2');
  let out;
  call2(later, { y: 3 }, 4).then(x => out = x);
  Promise.resolve().then(() => {}).then(() => { if (out !== 7) throw new Error('later: ' + out); });
  const round = Object.assign(function () { return call1(round, this) + 1; }, { more: 1 });
  is('round', err(() => call1(round, 1)), 'RangeError');
}
if (count < 2400) throw new Error('only ' + count);
