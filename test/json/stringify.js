// JSON.stringify is written in c. compared here with the same steps in plain javascript, for user code that runs in
// between (toJSON, getters, replacers, proxies) and for generated values
const check = (name, actual, expected) => {
  if (!Object.is(actual, expected)) throw new Error(name + ': got ' + String(actual) + ', expected ' + String(expected));
};

let seed = 4242;
const random = n => { seed = (Math.imul(seed, 1103515245) + 12345) & 0x7fffffff; return (seed >>> 8) % n; };

const wide = '\u2713';
const narrowed = s => (wide + s).slice(1); // stored with two bytes per character, equal to s

const quote = s => {
  let out = '"';
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i), next = s.charCodeAt(i + 1);
    if (c >= 0xd800 && c < 0xdc00 && next >= 0xdc00 && next < 0xe000) {
      out += s[i] + s[i + 1];
      i++;
    } else if (c === 0x22 || c === 0x5c) out += '\\' + s[i];
    else if (c >= 8 && c < 14 && c !== 11) out += '\\' + 'btn?fr'[c - 8];
    else if (c < 32 || (c >= 0xd800 && c < 0xe000)) out += '\\u' + (c + 65536).toString(16).slice(1);
    else out += s[i];
  }
  return out + '"';
};

const plain = (value, replacer, space) => {
  let list, call, gap = '', indent = '';
  if (typeof replacer === 'function') call = replacer;
  else if (Array.isArray(replacer)) {
    list = [];
    for (let i = 0; i < replacer.length; i++) {
      let item = replacer[i];
      if (item instanceof Number || item instanceof String || typeof item === 'number') item = String(item);
      if (typeof item === 'string' && !list.includes(item)) list.push(item);
    }
  }
  if (space instanceof Number) space = Number(space);
  if (space instanceof String) space = String(space);
  if (typeof space === 'number') for (let i = 1; i <= space && i <= 10; i++) gap += ' ';
  if (typeof space === 'string') gap = space.slice(0, 10);

  let around = null; // no arrays in here, Array.prototype gets a getter below
  const write = (holder, key) => {
    let v = holder[key];
    if ((typeof v === 'object' && v !== null) || typeof v === 'function' || typeof v === 'bigint') {
      const toJSON = v.toJSON;
      if (typeof toJSON === 'function') v = toJSON.call(v, key);
    }
    if (call) v = call.call(holder, key, v);
    if (v instanceof Number) v = Number(v);
    else if (v instanceof String) v = String(v);
    else if (v instanceof Boolean || v instanceof BigInt) v = v.valueOf();

    if (v === null) return 'null';
    if (typeof v === 'boolean') return v ? 'true' : 'false';
    if (typeof v === 'string') return quote(v);
    if (typeof v === 'number') return v - v === 0 ? String(v) : 'null';
    if (typeof v === 'bigint') throw new TypeError('BigInt');
    if (typeof v !== 'object') return undefined;
    if (JSON.isRawJSON(v)) return v.rawJSON;

    for (let up = around; up !== null; up = up.up) if (up.v === v) throw new TypeError('circular');
    around = { v, up: around };
    const before = indent, array = Array.isArray(v), keys = array ? null : list ?? Object.keys(v), n = array ? v.length : keys.length;
    indent += gap;
    let out = '';
    for (let i = 0; i < n; i++) {
      let part = write(v, array ? String(i) : keys[i]);
      if (array) part ??= 'null';
      else if (part !== undefined) part = quote(keys[i]) + (gap === '' ? ':' : ': ') + part;
      if (part !== undefined) out += (out === '' ? '' : ',') + (gap === '' ? '' : '\n' + indent) + part;
    }
    if (gap !== '' && out !== '') out += '\n' + before;
    indent = before;
    around = around.up;
    return array ? '[' + out + ']' : '{' + out + '}';
  };
  return write({ '': value }, '');
};

let sum = 0, texts = 0;
const outcome = f => {
  try {
    return f();
  } catch (e) {
    return 'throws ' + (e instanceof Error ? e.constructor.name : String(e));
  }
};
let log = [];
const same = (name, make, replacer, space) => {
  log = [];
  const want = outcome(() => plain(make(), replacer, space)), order = log.join();
  log = [];
  const got = outcome(() => JSON.stringify(make(), replacer, space));
  check(name, got, want);
  check(name + ', order of calls', log.join(), order);
  texts++;
  if (got !== undefined) for (let i = 0; i < got.length; i += 1 + (got.length >> 9)) sum = (Math.imul(sum, 31) + got.charCodeAt(i)) | 0;
};
const gaps = [ undefined, 2, '\t', wide, 10.9, 'more than ten chars', 0, '', new Number(3), new String('--'), 'ab' + wide + '\u00e9' ];
const everyGap = (name, make, replacer) => {
  for (let i = 0; i < gaps.length; i++) same(name + ', gap ' + i, make, replacer, gaps[i]);
};

// user code that runs in between
const logged = (name, result) => { log.push(name); return typeof result === 'function' ? result() : result; };
class Point {
  constructor(x, y) { this.x = x; this.y = y; }
  toJSON(key) { return logged('Point ' + typeof key + ' ' + key, () => [ this.x, this.y ]); }
}
class Plain {
  constructor(x) { this.x = x; this.next = null; }
  get hidden() { throw new Error('not an own property'); }
}
class Late extends Plain {}

const cases = {
  toJSON: () => ({ a: new Point(1, 2), b: [ new Point(3, 4), { toJSON: () => undefined }, 5 ], c: { toJSON: () => undefined }, d: 1 }),
  'toJSON of the outermost value': () => new Point(1, 2),
  'toJSON that returns undefined': () => ({ toJSON() {} }),
  'toJSON returns an object with one': () => ({ a: { toJSON: () => new Point(1, 2) } }),
  'toJSON that is not callable': () => ({ a: { toJSON: 1, b: 2 }, toJSON: null }),
  'inherited toJSON': () => [ Object.create({ toJSON() { return logged('inherited', 7); } }), Object.create({ x: 1 }) ],
  'toJSON as a getter': () => ({ a: { get toJSON() { return logged('get', () => () => logged('call', 3)); } }, b: 1 }),
  'toJSON of a function': () => { const f = () => {}; f.toJSON = () => 'f'; return { a: f, b: [ f, () => {} ] }; },
  'keys that look like it': () => ({ toJSO: 1, toJSONs: 2, tojson: 3, [narrowed('toJSON')]: 4 }),
  'two-byte toJSON key': () => ({ a: { [narrowed('toJSON')]: () => 'called' } }),
  'two-byte keys without a value': () => ({ a: wide, [wide + 'b']: { toJSON() {} }, c: 1, [wide]: { toJSON: () => wide } }),
  getters: () => ({ get a() { return logged('a', 1); }, b: 2, get c() { return logged('c', () => ({ get d() { return logged('d', wide); } })); } }),
  'getter that deletes a later key': () => ({ get a() { delete this.c; return 1; }, b: 2, c: 3, d: 4 }),
  'getter that adds a key': () => ({ get a() { this.z = 1; return 1; }, b: 2 }),
  'getter that changes a later value': () => ({ get a() { this.b = 'new'; return 1; }, b: 2, c: 3 }),
  'getter that redefines a later key': () => ({ get a() { Object.defineProperty(this, 'b', { get: () => logged('b', 5) }); return 1; }, b: 2, c: 3 }),
  'getter that hides a later key': () => ({ get a() { Object.defineProperty(this, 'b', { enumerable: false }); return 1; }, b: 2, c: 3 }),
  'toJSON that changes the holder': () => {
    const o = { a: { toJSON() { o.b = [ o.c ]; delete o.c; o.d = 1; return 0; } }, b: 1, c: 2, e: 3 };
    return o;
  },
  'nested values replaced while they are written': () => {
    const o = { a: { b: { toJSON() { o.a = 1; o.c = 'other'; return 'b'; } }, d: 1 }, c: { e: 1 } };
    return o;
  },
  'array that shrinks': () => { const a = [ 1, { toJSON() { a.length = 2; return 2; } }, 3, 4 ]; return a; },
  'array that grows': () => { const a = [ 1, { toJSON() { for (let i = 0; i < 40; i++) a.push(i); return 2; } }, 3 ]; return a; },
  'array emptied and filled again': () => { const a = [ { toJSON() { a.length = 0; a.push(7, 8); return 1; } }, 2, 3 ]; return a; },
  'array that gets a getter': () => { const a = [ { toJSON() { Object.defineProperty(a, 1, { get: () => logged('1', 9) }); return 1; } }, 2, 3 ]; return a; },
  'toJSON added to a prototype': () => {
    delete Late.prototype.toJSON;
    return [ new Late(1), { toJSON() { Late.prototype.toJSON = function () { return logged('late', this.x); }; return 0; } }, new Late(2), new Late(3) ];
  },
  'prototype changed': () => {
    const p = new Late(1);
    return [ p, { toJSON() { Object.setPrototypeOf(p, Point.prototype); return 0; } }, p, new Plain(2) ];
  },
  'throwing getter': () => ({ a: 1, get b() { throw 'b'; } }),
  'throwing toJSON': () => [ [ { toJSON() { throw 'c'; } } ] ],
  'other calls in between': () => ({
    a: wide, b: { toJSON: () => JSON.stringify({ x: [ 1, wide ], y: { toJSON: () => JSON.stringify([ 'inner', wide ]) } }) },
    c: 'after', d: [ { toJSON: () => JSON.stringify('x'.repeat(5000)).length }, wide ]
  }),
  'other calls that throw': () => ({
    a: 'before' + wide, b: { toJSON() {
      const seen = [];
      for (let i = 0; i < 3; i++) {
        try {
          JSON.stringify({ long: 'overwritten?'.repeat(9), w: wide, x: { toJSON() { throw i; } } });
        } catch (e) {
          seen.push(e, JSON.stringify([ i, wide ]));
        }
      }
      return seen;
    } }, c: wide + 'after'
  }),
  'a throw through two calls': () => ({
    a: 'before', b: { toJSON() {
      try {
        JSON.stringify([ 'one', { toJSON: () => JSON.stringify([ 'two', { toJSON() { throw 'x'; } } ]) } ]);
      } catch (e) {
        return [ e, { toJSON: () => JSON.stringify([ wide, 'three' ]) } ];
      }
    } }, c: 'after'
  }),
  proxies: () => {
    const handler = name => ({
      get(target, key) { log.push(name + ' get ' + String(key)); return target[key]; },
      ownKeys(target) { log.push(name + ' ownKeys'); return Reflect.ownKeys(target); },
      getOwnPropertyDescriptor(target, key) { log.push(name + ' descriptor ' + String(key)); return Reflect.getOwnPropertyDescriptor(target, key); }
    });
    return { o: new Proxy({ a: 1, b: [ wide ], c: undefined, 3: 4 }, handler('o')), a: new Proxy([ 1, , { x: 1 } ], handler('a')) };
  },
  'proxy of a proxy': () => new Proxy(new Proxy([ 1, [ 2 ] ], {}), {}),
  'proxy as a prototype': () => Object.create(new Proxy({}, { get(t, key) { log.push('get ' + String(key)); } }), { a: { value: 1, enumerable: true } })
};
const replacers = {
  none: undefined,
  same: (key, value) => value,
  logged(key, value) { log.push(typeof key + ' ' + key + ' ' + typeof value + ' ' + typeof this); return value; },
  changing(key, value) { return typeof value === 'number' ? 'n' + value : key === 'b' ? undefined : value; },
  list: [ 'b', 'a', 'x', 3, wide, 'b', new String('c'), new Number(1), null, {}, 'toJSON' ],
  'empty list': []
};
for (const name in cases) for (const r in replacers) same(name + ', replacer ' + r, cases[name], replacers[r]);
for (const name in cases) for (let i = 1; i < 4; i++) same(name + ', gap ' + i, cases[name], undefined, gaps[i]);

// prototypes of all objects and arrays with a toJSON, also added and removed during a call
const several = () => [ { a: 1 }, [ 1, [ 2 ] ], new Plain(3), { b: { c: {} } }, Object.create(null) ];
for (const proto of [ Object.prototype, Array.prototype ]) {
  const toJSON = function (key) { return logged('proto ' + key, Array.isArray(this) ? this.length : Object.keys(this).join()); };
  const define = () => Object.defineProperty(proto, 'toJSON', { value: toJSON, configurable: true });
  define();
  same('toJSON on a prototype', several);
  delete proto.toJSON;
  same('without it', several);
  same('during a call', () => { delete proto.toJSON; return [ several(), { toJSON() { define(); return 1; } }, several() ]; });
  same('removed during a call', () => { define(); return Object.create(null, { a: { value: several(), enumerable: true }, b: { enumerable: true, get() { delete proto.toJSON; } }, c: { value: several(), enumerable: true } }); });
  delete proto.toJSON;
  same('without it again', several);
}
Object.defineProperty(Array.prototype, 1, { get: () => logged('hole', 'from the prototype'), configurable: true });
same('holes', () => [ 1, , 3, , ]);
delete Array.prototype[1];
same('holes', () => [ 1, , 3, , ]);
same('only holes', () => new Array(5));

// kinds of values
const many = n => { const o = {}; for (let i = 0; i < n; i++) o[i % 3 === 0 ? 'k' + i : i % 3 === 1 ? wide + i : i * 7 % 100] = i % 5 === 0 ? undefined : 'v' + i; return o; };
const removed = () => { const o = { a: 1, b: 2, c: wide, 5: 5, d: {} }; delete o.b; o.b = 3; delete o.a; return o; };
const joined = () => { let s = ''; for (let i = 0; i < 40; i++) s += i + '"'; return s; };
const kinds = {
  numbers: () => [ 0, -0, 1, 9, 10, 99, 100, 12345, -1, -99, 4294967295, 4294967296, 1e21, 1.5, -0.001, 1e-7, 1e-300, 1.7976931348623157e308, NaN, Infinity, -Infinity ],
  others: () => [ true, false, null, undefined, Symbol('s'), () => {}, class {}, Math.max ],
  'other values of keys': () => ({ a: true, b: false, c: null, d: undefined, e: Symbol('s'), f: () => {}, g: class {}, [Symbol('h')]: 1, i: NaN, j: -0 }),
  boxed: () => ({ a: new Number(5), b: new String('text'), c: new Boolean(false), d: [ new String(wide), Object(true) ], e: Object.assign(new Number(1), { toString: () => '7', valueOf: () => 8 }) }),
  bigint: () => ({ a: 1, b: 2n }),
  'boxed bigint': () => [ Object(3n) ],
  'other objects': () => ({ map: new Map([ [ 1, 2 ] ]), set: new Set([ 1 ]), date: new Date(86400000), error: new Error('x'), re: /x/, typed: new Uint8Array([ 1, 2 ]), buffer: new ArrayBuffer(2) }),
  'invalid date': () => ({ a: new Date(NaN) }),
  'raw JSON': () => ({ a: JSON.rawJSON('1e1000'), b: [ JSON.rawJSON('"' + wide + '"'), JSON.rawJSON('true') ], c: wide }),
  'index keys': () => ({ b: 1, 10: 'ten', 2: 'two', '01': 'text', 0: 'zero', '-1': 'text', 4294967295: 'text', a: 2, '1.5': 1 }),
  'keys with escapes': () => ({ 'a"b': 1, 'c\\': 2, 'line\n': 3, '\u0001': 4, '': 5, [wide + '"']: 6, '\u00e9': 7, '\ud800': 8 }),
  'long keys': () => ({ 'exactly 13 ch': 1, 'exactly 14 cha': 2, 'a key that is longer than sixteen characters': 3, ['k'.repeat(5000)]: 4, z: 5 }),
  empty: () => ({ a: {}, b: [], c: '', d: [ [], {} ] }),
  'null prototype': () => Object.assign(Object.create(null), { a: 1, b: Object.create(null) }),
  classes: () => [ new Plain(1), new Plain(wide), new Late([ new Plain({}) ]) ],
  'many keys': () => many(150),
  'some keys': () => many(40),
  'removed keys': removed,
  'keys that are not enumerable': () => Object.defineProperty({ a: 1, b: 2, c: 3 }, 'b', { enumerable: false }),
  frozen: () => Object.freeze({ a: 1, b: Object.freeze([ 1, 2 ]) }),
  'array with other properties': () => { const a = [ 1, 2 ]; a.extra = 3; return { a, b: [ a ] }; },
  'array with a toJSON': () => { const a = [ 1, 2 ]; a.toJSON = () => 'array'; return { a, b: [ a, [ 3 ] ] }; },
  'subclass of array': () => { class List extends Array { toJSON() { return 'list ' + this.length; } } return [ new List(1, 2, 3), Object.setPrototypeOf([ 1 ], null) ]; },
  'joined text': () => ({ a: joined(), b: [ joined() ], c: many(80), d: joined() + wide }),
  'joined text in a large object': () => { const o = many(80); o.text = joined(); return o; },
  'same object twice': () => { const o = { a: [ 1 ] }; return [ o, o, o.a, { o } ]; },
  circular: () => { const o = { a: { b: [ 1 ] } }; o.a.b.push(o); return o; },
  'circular array': () => { const a = [ 1 ]; a[1] = [ [ [ a ] ] ]; return a; },
  'circular through toJSON': () => { const o = { a: 1, b: { toJSON: () => [ o ] } }; return o; },
  text: () => 'text', 'wide text': () => wide, undefined: () => undefined, function: () => () => {}, symbol: () => Symbol(), number: () => 1.25, null: () => null
};
for (const name in kinds) {
  everyGap(name, kinds[name]);
  for (const r in replacers) if (r !== 'none') same(name + ', replacer ' + r, kinds[name], replacers[r], 1);
}

// texts of every length with a special char at every place, stored with one and two bytes per char
const specials = [ '"', '\\', '\n', '\u0000', '\u001f', '\u007f', '\u0080', '\u00ff', '\b\t\f\r\v', '\ud83d\ude00', '\ud83d', '\ude00', '\ude00\ud83d', '\u2028', '\ud7ff\ue000' ];
for (let n = 0; n < 21; n++) {
  const base = 'abcdefghijklmnopqrstu'.slice(0, n);
  const list = [ base, narrowed(base), base + wide ];
  for (let at = 0; at <= n; at++) {
    const s = specials[(n + at) % specials.length], text = base.slice(0, at) + s + base.slice(at);
    list.push(text, narrowed(text), text + s + base, wide + text);
  }
  same('text of ' + n, () => list);
  same('keys of ' + n, () => { const o = {}; for (let i = 0; i < list.length; i++) o[list[i]] = i; return o; });
}
for (let i = 0; i < specials.length; i++) for (let k = 0; k < specials.length; k++) same('special chars', () => [ specials[i] + specials[k], 'abcdefg' + specials[i] + 'hijklmno' + specials[k] ]);

// generated values
const text = () => {
  let s = '';
  for (let i = random(4); i > 0; i--) s += random(6) === 0 ? specials[random(specials.length)] : 'some words of text'.slice(random(6), 6 + random(13));
  return random(5) === 0 ? narrowed(s) : s;
};
const names = [ 'id', 'name', 'value', 'list', 'x', 'y', 'next', 'a longer name of a key', '3', '12', '0', wide, 'q"' ];
const generate = depth => {
  switch (random(depth > 0 ? 18 : 11)) {
    case 0: return random(100);
    case 1: return random(1000000) - 500000;
    case 2: return random(100000) / 64;
    case 3: return [ NaN, 1e300, -0, 1e-10, 2 ** 53, null, undefined ][random(7)];
    case 4: return random(2) === 0;
    case 5: case 6: case 7: return text();
    case 8: return [ null, undefined, () => {}, new Point(1, wide), new Number(4), new Date(random(1e9)) ][random(6)];
    case 9: return [];
    case 10: return {};
    case 11: case 12: {
      const a = [];
      for (let i = random(8); i > 0; i--) {
        if (random(12) === 0) a.length++;
          else a.push(generate(depth - 1));
      }
      return a;
    }
    case 13: {
      const p = new Plain(generate(depth - 1));
      p.next = generate(depth - 1);
      return p;
    }
    case 14: return new Map([ [ generate(0), 1 ] ]);
    default: {
      const o = random(9) === 0 ? Object.create(null) : {};
      for (let i = random(8); i > 0; i--) o[names[random(names.length)]] = generate(depth - 1);
      if (random(9) === 0) delete o.name;
      if (random(19) === 0) for (let i = 0; i < 70; i++) o['key' + i] = generate(0);
      return o;
    }
  }
};
for (let i = 0; i < 1500; i++) {
  const start = seed;
  same('generated ' + i, () => { seed = start; return generate(4); }, i % 7 === 0 ? replacers.changing : i % 11 === 0 ? replacers.list : undefined, i % 5 === 0 ? gaps[i / 5 % gaps.length] : undefined);
}

// more shapes than are remembered, and text that grows and is then given back
const shapes = {};
for (let i = 0; i < 4500; i++) shapes['s' + i % 40] = { ['key' + i]: i, inner: { ['other' + i]: [ i ] } };
same('many shapes', () => shapes);
const wrap = { first: 1, second: [], third: 3 };
for (let i = 0; i < 4500; i++) wrap.second.push({ ['key' + i]: i });
same('shapes that are forgotten during a call', () => ({ wrap, last: 1 }));
const large = [];
for (let i = 0; i < 3000; i++) large.push('0123456789'.repeat(i % 50), i % 700 === 0 ? wide : i);
same('large', () => large);
same('small after it', () => [ 1, wide ]);

let deep = [ wide ];
for (let i = 0; i < 1500; i++) deep = i % 2 ? [ deep ] : { deep };
same('deep', () => deep);

// numbers in a row, until something else comes
const others = [ 0, -0, null, undefined, true, 'text', wide, [], [ 1, [ 2 ] ], {}, new Late(1), new Number(5), new (class extends Array {})(3) ];
for (let n = 0; n < 6; n++) for (let at = 0; at <= n; at++) for (let k = 0; k < others.length; k++) same(n + ' numbers and at ' + at + ' other ' + k, () => {
  const a = [];
  for (let i = 0; i < n; i++) a.push(i * 1.25 - at);
  a.splice(at, 0, others[k]);
  if (k % 3 === 0) a.length += at;
  return [ a, { a } ];
}, undefined, k % 4 ? undefined : gaps[n]);

// circles are found before user code sees them, at any depth
for (let n = 1; n < 80; n += n % 9 + 1) for (let to = 0; to < n; to += n % 7 + 3) for (let calls = 0; calls < 3; calls++) same('circle of ' + (n - to) + ' at ' + n, () => {
  const all = [];
  for (let i = 0; i < n; i++) {
    all.push(i % 3 ? { i, next: null } : [ i, null ]);
    if (i) all[i - 1][i % 3 === 1 ? 1 : 'next'] = all[i];
  }
  const end = { back: all[to] };
  if (calls === 1) end.back = { toJSON() { log.push('toJSON'); return all[to]; } };
  if (calls === 2) all[to].last = { toJSON() { log.push('last'); return 1; } };
  all[n - 1][n % 3 === 1 ? 1 : 'next'] = end;
  return all[0];
}, calls && n % 2 ? replacers.logged : undefined);

// a list of keys: of objects with other keys, in another order, that change in between
const listed = [ 'c', 'k3', 'a', 'none', 7, 'b', 'k0' ];
const later = change => () => { const o = { a: 1, b: { toJSON() { change(o); return 'b'; } }, c: { toJSON() { change(o); return { c: 'c', a: [ o.a ] }; } } }; return [ o, o ]; };
const listedCases = {
  'other orders': () => [ { a: 1, b: 2, c: 3 }, { c: 1, b: 2, a: 3 }, { b: 1 }, { x: 1 }, {}, { 7: 1, a: { 7: wide } }, [ 1, { b: 1, z: 2 } ] ],
  many: () => [ many(150), many(9), Object.create({ a: 1, b: 2 }), removed() ],
  'a key added': later(o => { o.k0 = 5; }),
  'a key removed': later(o => { delete o.b; }),
  'a value changed': later(o => { o.b = o.a = 'new'; }),
  'a getter added': later(o => { Object.defineProperty(o, 'b', { get: () => logged('b', 1), configurable: true }); }),
  'other objects': () => [ new Date(0), new Map(), Object.assign(new Set(), { a: 1 }), Object.assign([ 1, 2 ], { a: 1 }), Object.assign(() => {}, { a: 1 }) ]
};
for (const name in listedCases) for (let i = 0; i < 3; i++) same('list of keys, ' + name, listedCases[name], listed, gaps[i]);

// what space is comes first
log = [];
JSON.stringify({ toJSON() { log.push('toJSON'); } }, () => { log.push('replacer'); }, Object.assign(new Number(1), { valueOf() { log.push('space'); return 2; } }));
check('space first', log.join(), 'space,toJSON,replacer');

// objects that only the text is made of, while other ones are allocated
const fresh = n => ({ toJSON() { const a = []; for (let i = 0; i < 300; i++) a.push({ i, n }); return n ? { n: fresh(n - 1), l: [ a.length ] } : [ a[299].i ]; } });
for (let i = 0; i < 30; i++) check('kept', JSON.stringify([ fresh(20) ]), '[' + '{"n":'.repeat(20) + '[299]' + ',"l":[300]}'.repeat(20) + ']');

check('callable proxies', JSON.stringify([ new Proxy(() => {}, {}), { f: new Proxy(() => {}, {}) } ]), '[null,{}]');
check('arguments', JSON.stringify.length, 3);
check('no arguments', JSON.stringify(), undefined);
check('number of texts', texts, 3321);
check('all text', sum, 1310961729);
// the object around the outermost value is made without running setters
Object.defineProperty(Object.prototype, '', { set() { throw new Error('setter ran'); }, configurable: true });
let around;
check('replacer', JSON.stringify({ a: 1 }, function (k, v) { if (k === '') around = this; return v; }), '{"a":1}');
check('object around the value', JSON.stringify(Object.getOwnPropertyDescriptor(around, '')), '{"value":{"a":1},"writable":true,"enumerable":true,"configurable":true}');
delete Object.prototype[''];

console.log('ok');
