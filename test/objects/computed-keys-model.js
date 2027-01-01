// random reads, writes and deletes by computed keys, with a Map as the model. takes a seed
const seed0 = +(process.argv[2] ?? 1);
let s = seed0 * 2654435761 >>> 0;
const rnd = n => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s % n; };
const fail = m => { throw new Error(m + ' (seed ' + seed0 + ')'); };
const pre = [ '', 'key', 'some longer text to be a key ', 'ä', '\u4e2d' ][rnd(5)];
const texts = [];
for (let i = 0; i < 3000; i++) texts.push(pre + (i * 7919 % 10007).toString(36));
const syms = []; for (let i = 0; i < 10; i++) syms.push(Symbol('s' + i));
const key = n => { const i = rnd(n); switch (rnd(12)) { case 0: return pre + (i * 7919 % 10007).toString(36); case 1: return i; case 2: return i + ''; case 3: return syms[i % 10]; case 4: return -i - .5; default: return texts[i]; } };
const norm = k => typeof k === 'symbol' ? k : String(k);
const get = (o, k) => o[k], set = (o, k, v) => { o[k] = v; };
function strictSet(o, k, v) { 'use strict'; o[k] = v; }
let junk = [];
function run(o, m, n, steps, read, frozen) {
  for (let i = 0; i < steps; i++) {
    const k = key(n), t = norm(k);
    switch (rnd(14)) {
      case 0: case 1: case 2: { const v = rnd(3) ? i : { i }; if (rnd(2)) set(o, k, v); else strictSet(o, k, v); m.set(t, v); break; }
      case 3: { const v = 'v' + i; o[k] = v; m.set(t, v); break; }
      case 4: { if (delete o[k] !== true) fail('delete'); m.delete(t); break; }
      case 5: if (k in o !== m.has(t) && !(t in read)) fail('in ' + String(k)); break;
      case 6: if (Object.hasOwn(o, k) !== m.has(t)) fail('hasOwn ' + String(k)); break;
      case 7: if (Object.prototype.hasOwnProperty.call(o, k) !== m.has(t)) fail('hasOwnProperty ' + String(k)); break;
      case 8: { o[k] = (typeof o[k] === 'number' ? o[k] : 0) + 1; const was = m.get(t); m.set(t, (typeof was === 'number' ? was : 0) + 1); break; }
      case 9: if (rnd(8) === 0) junk = []; else junk.push(new Array(rnd(200)).fill(i), 't' + i + pre); break;
      default: { const v = get(o, k), w = m.has(t) ? m.get(t) : read[t]; if (v !== w) fail('get ' + String(k) + ': ' + String(v) + ' instead of ' + String(w)); }
    }
  }
  const order = [ ...m.keys() ], index = x => typeof x === 'string' && /^(0|[1-9]\d*)$/.test(x) && +x < 4294967295;
  const want = [ ...order.filter(index).sort((a, b) => a - b), ...order.filter(x => typeof x === 'string' && !index(x)) ];
  const own = Object.keys(o);
  if (own.length !== want.length || own.some((x, i) => x !== want[i])) fail('keys ' + own.slice(0, 5) + ' instead of ' + want.slice(0, 5));
  if (Object.getOwnPropertySymbols(o).length !== order.filter(x => typeof x === 'symbol').length) fail('symbols');
  for (const x of own) if (o[x] !== m.get(x)) fail('at the end ' + x);
  let c = 0; for (const x in o) if (Object.hasOwn(o, x)) c++;
  if (c !== want.length) fail('for in');
}
for (let r = 0; r < 15; r++) {
  const n = [ 5, 12, 40, 70, 300, 3000 ][rnd(6)], steps = n * 12 + 50;
  const proto = { inherited: 1, [texts[1]]: 'from the prototype' };
  switch (rnd(5)) {
    case 0: run(Object.create(null), new Map(), n, steps, {}); break;
    case 1: run(Object.create(proto), new Map(), n, steps, proto); break;
    case 2: { const o = JSON.parse('{"a":1,"b":{"c":2}}'); run(o, new Map([ [ 'a', o.a ], [ 'b', o.b ] ]), n, steps, {}); break; }
    case 3: { class A { constructor() { this.x = 1; } get y() { return 5; } } run(new A(), new Map([ [ 'x', 1 ] ]), n, steps, { y: 5 }); break; }
    default: run({}, new Map(), n, steps, {});
  }
}
// what Object.prototype gets later
const late = {}, k1 = texts[17], k2 = texts[18], k3 = texts[19];
for (let i = 0; i < 100; i++) late[texts[100 + i]] = i;
const small = { q: 1 };
for (const o of [ late, small ]) for (const k of [ k1, k2, k3 ]) for (let i = 0; i < 3; i++) if (o[k] !== undefined || k in o) fail('before');
Object.prototype[k1] = 'root';
for (const o of [ late, small ]) { if (o[k1] !== 'root' || !(k1 in o) || Object.hasOwn(o, k1)) fail('root'); }
delete Object.prototype[k1];
let got = 0;
Object.defineProperty(Object.prototype, k2, { set(v) { got += v; }, get() { return got; }, configurable: true });
Object.defineProperty(Object.prototype, k3, { value: 7, writable: false, configurable: true });
for (const o of [ late, small ]) {
  o[k2] = 5; if (Object.hasOwn(o, k2)) fail('setter');
  o[k3] = 5; if (Object.hasOwn(o, k3) || o[k3] !== 7) fail('read-only');
  let threw = false; try { strictSet(o, k3, 1); } catch (e) { threw = e instanceof TypeError; } if (!threw) fail('no TypeError');
  if (o[k1] !== undefined) fail('still there');
  o[k1] = 1; if (o[k1] !== 1) fail('own');
}
if (got !== 10) fail('setter calls ' + got);
delete Object.prototype[k2]; delete Object.prototype[k3];
for (const [ how, sealed ] of [ [ 'freeze', 2 ], [ 'seal', 1 ], [ 'preventExtensions', 0 ] ]) for (const big of [ 3, 100 ]) {
  const o = {}; for (let i = 0; i < big; i++) o[texts[i]] = i;
  o[texts[1]]; Object[how](o);
  for (let i = 0; i < 3; i++) { o[texts[1]] = 50 + i; o[texts[500]] = 1; }
  if (o[texts[1]] !== (sealed === 2 ? 1 : 52) || texts[500] in o) fail(how);
  if ((delete o[texts[2]]) !== !sealed || Object.hasOwn(o, texts[2]) === !sealed) fail(how + ' delete');
}
let threw = 0;
for (const x of [ null, undefined ]) for (const k of [ texts[0], syms[0], 3 ]) { try { get(x, k); } catch (e) { if (e instanceof TypeError) threw++; } try { (x === null ? set : strictSet)(x, k, 1); } catch (e) { if (e instanceof TypeError) threw++; } }
if (threw !== 12) fail('null ' + threw);
for (const x of [ 5, true, 'text', 10n, Symbol('x') ]) { if (get(x, texts[3]) !== undefined || get(x, 'constructor') === undefined) fail('primitive'); set(x, texts[3], 1); }
const pd = {}; pd['__proto__'] = { deep: 3 }; if (get(pd, 'deep') !== 3 || Object.keys(pd).length) fail('__proto__');
const pp = '__pro' + (texts.length ? 'to__' : ''), pe = {}; for (let i = 0; i < 80; i++) pe[texts[i]] = i; pe[pp] = { deep: 4 }; if (get(pe, 'deep') !== 4 || Object.hasOwn(pe, pp) || pe[pp].deep !== 4) fail('__proto__ of a dictionary');
