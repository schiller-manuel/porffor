// revivers against the walk of the standard: ones that delete, replace and add what is still to come,
// with other kinds of objects put in, and ones that ask for the text of a value
let count = 0;
const plain = (holder, key, f) => {
  const value = holder[key];
  if (typeof value === 'function' || typeof value === 'object' && value !== null) {
    const names = Array.isArray(value) ? null : Object.keys(value), n = names ? names.length : value.length;
    for (let i = 0; i < n; i++) {
      const name = names ? names[i] : String(i), got = plain(value, name, f);
      if (got === undefined) Reflect.deleteProperty(value, name);
        else Reflect.defineProperty(value, name, { value: got, writable: true, enumerable: true, configurable: true });
    }
  }
  return f.call(holder, key, value);
};
const show = (v, level = 0) => {
  if (typeof v === 'string') return `'${v}'`;
  if (Object.is(v, -0)) return '-0';
  if (typeof v !== 'object' && typeof v !== 'function' || v === null || level > 6) return String(v);
  return (Array.isArray(v) ? 'list' + v.length : typeof v) + '{' + Object.keys(v).map(k => k + ':' + show(v[k], level + 1)).join() + '}';
};
const outcome = (f, log) => {
  let out;
  try { out = show(f()); } catch (e) { out = e.name + ' ' + e.message; }
  return log.join(' ') + ' = ' + out;
};
// change(holder, key, value, log) gives the new value
const run = (what, text, change) => {
  count++;
  let log = [];
  const reviver = function (key, value) { log.push(typeof key === 'string' ? key : typeof key); return change(this, key, value, log); };
  const got = outcome(() => JSON.parse(text, reviver), log);
  log = [];
  const want = outcome(() => plain({ '': JSON.parse(text) }, '', reviver), log);
  if (got !== want) throw new Error(`${what}: ${got.slice(0, 500)}, expected ${want.slice(0, 500)}`);
};
const more = v => typeof v === 'number' ? v + 1 : v;
const first = (log, holder, key, change) => { if (log.length < 4 && (key === 'a' || key === '0' || key === 'key1')) change(holder); };

const small = '{"a":1,"b":{"x":1,"y":[1,2,3]},"c":[{"q":1},{"q":2}],"d":"text","e":null}';
const list = '[1,2,3,4,5]';
const long = JSON.stringify(Array.from({ length: 123 }, (_, i) => i));
const wide = '{' + Array.from({ length: 70 }, (_, i) => `"key${i}":${i % 3 ? i : `{"v":${i}}`}`) + '}';
const index = '{"b":1,"2":2,"a":3,"1":4,"__proto__":5,"":6,"ä":7,"€":8}';
let deep = '1';
for (let i = 0; i < 500; i++) deep = i % 2 ? `[${deep}]` : `{"k":${deep}}`;

for (const text of [ small, list, long, wide, index, deep, '7', '"x"', 'null', '[]', '{}', '[[],{},[[]]]', '[0,-0,{"z":-0,"n":0}]' ]) {
  run('as it was', text, (o, k, v) => v);
  run('one more', text, (o, k, v) => more(v));
  run('no numbers', text, (o, k, v) => typeof v === 'number' ? undefined : v);
  run('few numbers', text, (o, k, v) => v % 5 === 0 ? undefined : v);
  run('other zeros', text, (o, k, v) => v === 0 ? -v : v);
  run('NaN', text, (o, k, v) => typeof v === 'number' ? NaN : v);
  run('without the last', text, (o, k, v) => k === 'e' || k === '4' || k === 'key69' ? undefined : v);
  run('all the same', text, () => 1);
  run('nothing', text, () => undefined);
  run('other types', text, (o, k, v) => [ v, 10n, Symbol('s'), true, null, 'text ' + k, more, [ k ], { k } ][k.length % 9]);
}
for (const [ what, change ] of Object.entries({
  'deletes the next': o => { delete o.b; delete o[1]; delete o.key2; },
  'deletes itself': o => { delete o.a; delete o[0]; delete o.key1; },
  'deletes many': o => { for (let i = 10; i < 60; i++) { delete o['key' + i]; delete o[i]; } },
  'deletes and adds': o => { delete o.d; o.d = 'late'; o.f = 'more'; },
  'adds': o => { for (let i = 0; i < 90; i++) o['new' + i] = i; },
  'replaces': o => { o.c = { deeper: [ 1 ] }; o[2] = [ 1, { q: 2 } ]; o.key4 = { v: 3 }; },
  'joins texts': o => { o.d = o[2] = o.key4 = ''; for (let i = 0; i < 40; i++) { o.d += 'text' + i; o[2] += 'text' + i; o.key4 += 'text' + i; } },
  'a getter': o => { for (const k of [ 'd', '2', 'key4' ]) if (k in o) Object.defineProperty(o, k, { get: () => 'got', configurable: true, enumerable: true }); },
  'a getter that stays': o => { for (const k of [ 'd', '2', 'key4' ]) if (k in o) Object.defineProperty(o, k, { get: () => 5, configurable: false }); },
  'read-only': o => { for (const k of [ 'd', '2', 'key4' ]) if (k in o) Object.defineProperty(o, k, { value: 7, writable: false }); },
  'read-only for good': o => { for (const k of [ 'd', '2', 'key4' ]) if (k in o) Object.defineProperty(o, k, { value: 7, writable: false, configurable: false }); },
  'hides': o => { for (const k of [ 'd', '2', 'key4' ]) if (k in o) Object.defineProperty(o, k, { enumerable: false }); },
  'freezes': Object.freeze,
  'seals': Object.seal,
  'closes': Object.preventExtensions,
  'deletes and closes': o => { delete o.b; delete o[1]; delete o.key2; Object.preventExtensions(o); },
  'grows': o => { if (Array.isArray(o)) o.push(9, 9); },
  'shrinks': o => { if (Array.isArray(o)) o.length = 2; },
  'names a list': o => { if (Array.isArray(o)) o.name = 'x'; },
  'other prototype': o => { delete o[1]; delete o.b; delete o.key2; Object.setPrototypeOf(o, { 1: 'inherited', b: 'inherited', key2: 'inherited' }); },
  'is a prototype': o => { Object.create(o).a; },
  'typed array': o => { o.b = o[1] = o.key2 = new Uint8Array([ 1, 2, 3 ]); },
  'class': o => { o.b = o[1] = o.key2 = new class P { x = 1; y = [ 2 ]; get z() { return 3; } }(); },
  'map': o => { const m = o.b = o[1] = o.key2 = new Map([ [ 1, 2 ] ]); m.own = 4; },
  'function': o => { const f = o.b = o[1] = o.key2 = () => 1; f.own = 4; },
  'text object': o => { o.b = o[1] = o.key2 = Object('ab'); },
  'hidden names': o => { o.b = o[1] = o.key2 = Object.defineProperty({ n: 2, [Symbol('s')]: 1 }, 'hidden', { value: 5, enumerable: false }); }
})) for (const text of [ small, list, wide, index, '{"b":1,"a":2,"c":3,"d":4}' ]) {
  run(what, text, (o, k, v, log) => { first(log, o, k, change); return v; });
  run(what + ', one more', text, (o, k, v, log) => { first(log, o, k, change); return more(v); });
  run(what + ', deleting', text, (o, k, v, log) => { first(log, o, k, change); return k === 'd' || k === '2' || k === 'key4' ? undefined : v; });
}

const watched = (of, log, more) => new Proxy(of, {
  ownKeys(t) { log.push('names'); return Reflect.ownKeys(t); },
  get(t, k) { log.push('get ' + String(k)); return t[k]; },
  deleteProperty(t, k) { log.push('delete ' + String(k)); return delete t[k]; },
  defineProperty(t, k, d) { log.push('define ' + String(k) + Object.keys(d)); return Reflect.defineProperty(t, k, d); },
  ...more
});
for (const text of [ small, list ]) for (const f of [ v => v, more, v => typeof v === 'number' ? undefined : v ]) {
  run('proxy', text, (o, k, v, log) => { first(log, o, k, o => { o.b = o[1] = watched({ x: 1, y: { z: 2 } }, log); }); return f(v); });
  run('proxy of a list', text, (o, k, v, log) => { first(log, o, k, o => { o.b = o[1] = watched([ 1, [ 2 ] ], log); }); return f(v); });
  run('proxy that refuses', text, (o, k, v, log) => { first(log, o, k, o => { o.b = o[1] = watched({ x: 1 }, log, { defineProperty: () => false }); }); return f(v); });
  run('proxy that throws', text, (o, k, v, log) => { first(log, o, k, o => { o.b = o[1] = watched({ x: 1 }, log, { defineProperty() { throw new RangeError('no'); } }); }); return f(v); });
}
run('throws', small, (o, k, v) => { if (k === 'y') throw new TypeError('from it'); return v; });
run('parses in it', '{"a":"{\\"b\\":[1,2]}","c":"[3]"}', (o, k, v) => typeof v === 'string' ? JSON.parse(v, (k, v) => typeof v === 'number' ? v * 10 : v) : v);
run('holder', small, (o, k, v) => k === '' ? [ Object.keys(o).length, o[''] === v, Object.getPrototypeOf(o) === Object.prototype ] : v);

// ones that can see a third argument
const same = (what, got, want) => { count++; if (got !== want) throw new Error(`${what}: ${got}, expected ${want}`); };
const texts = '{"a":1.50,"b":[1e2,"\\u0041",{"c":true}],"d":-0}', sources = '1.50 1e2 "\\u0041" true undefined undefined -0 undefined';
let seen;
const three = (k, v, context) => { seen.push(String(context.source)); return v; };
for (const [ what, f ] of Object.entries({
  three,
  destructured: (k, v, { source }) => { seen.push(String(source)); return v; },
  default: (k, v, context = 1) => { seen.push(String(context.source)); return v; },
  arguments() { seen.push(String(arguments[2].source)); return arguments[1]; },
  rest: (...all) => { seen.push(String(all[2].source)); return all[1]; },
  bound: three.bind(null),
  proxy: new Proxy(three, {})
})) {
  seen = [];
  JSON.parse(texts, f);
  same(what, seen.join(' '), sources);
}
seen = [];
for (const f of [ three, (k, v) => v, three, more ]) JSON.parse('[2.0]', f);
same('by turns', seen.join(' '), '2.0 undefined 2.0 undefined');
same('no function', JSON.stringify([ JSON.parse('[1]', { a: 1 }), JSON.parse('[2]', null), JSON.parse('[3]', new Proxy({}, {})) ]), '[[1],[2],[3]]');
same('count', count, 571);
console.log('ok');
