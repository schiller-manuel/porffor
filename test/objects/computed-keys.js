// o[k], k in o, Object.hasOwn(o, k) and delete o[k] with keys made at run time
const more = process.argv.length > 50 ? 'x' : '';
const fail = m => { throw new Error(m); };
const get = (o, k) => o[k], set = (o, k, v) => { o[k] = v; }, has = (o, k) => k in o, own = (o, k) => Object.hasOwn(o, k);
const eq = (a, b, m) => { if (!Object.is(a, b)) fail(m + ': ' + String(a) + ' instead of ' + String(b)); };

// what Object.prototype gets while the program starts, keys that grew
{
  Object.prototype.early = 'early';
  Object.defineProperty(Object.prototype, 'counted', { get() { return typeof this; }, configurable: true });
  const objects = () => { const d = {}; for (let i = 0; i < 100; i++) d['k' + more + i] = i; const s = {}; s['a' + more] = 1; return [ d, s, JSON.parse('{"a":1,"b":2}'), Object.create({ up: 1 }) ]; };
  for (let r = 0; r < 4; r++) for (const o of objects()) {
    if (get(o, 'ear' + more + 'ly') !== 'early') fail('early');
    if (get(o, 'count' + more + 'ed') !== 'object') fail('counted');
    if (!(('ear' + more + 'ly') in o)) fail('in');
    if (Object.hasOwn(o, 'ear' + more + 'ly')) fail('hasOwn');
    if (get(o, 'la' + more + 'te') !== undefined) fail('late too early');
  }
  Object.assign(Object.prototype, { ['la' + more + 'te']: 5 });
  for (let r = 0; r < 4; r++) for (const o of objects()) if (get(o, 'la' + more + 'te') !== 5 || !(('la' + more + 'te') in o)) fail('late');
  delete Object.prototype.early; delete Object.prototype.late; delete Object.prototype.counted;
  for (let r = 0; r < 4; r++) for (const o of objects()) for (const k of [ 'early', 'late', 'counted' ]) if (get(o, k + more) !== undefined || (k + more) in o) fail('still there: ' + k);
  // keys that grew where they are stored
  const grown = [ 'a', 'b' ], obj = { t: 'c' }, dict = {}; for (let i = 0; i < 100; i++) dict['x' + i] = 'd' + i;
  for (let i = 0; i < 40; i++) { grown[0] += more + i; grown[1] += 'some more text ' + i; obj.t += 'text' + i + more; dict.x5 += 'more text' + more + i; dict['x' + more + 6] += 'text ' + i; }
  const seen = {}, seen2 = {}; for (let i = 0; i < 50; i++) seen2['q' + i + more] = i;
  for (const s of [ seen, seen2 ]) for (let r = 0; r < 3; r++) {
    for (const k of grown) s[k] = (s[k] || 0) + 1;
    s[obj.t] = (s[obj.t] || 0) + 1; s[dict.x5] = (s[dict.x5] || 0) + 1; s[dict['x' + more + 6]] = (s[dict['x' + more + 6]] || 0) + 1;
  }
  for (const s of [ seen, seen2 ]) {
    let a = 'a', b = 'b', t = 'c', x5 = 'd5', x6 = 'd6';
    for (let i = 0; i < 40; i++) { a = a + i; b = b + 'some more text ' + i; t = t + 'text' + i; x5 = x5 + 'more text' + i; x6 = x6 + 'text ' + i; }
    for (const k of [ a, b, t, x5, x6 ]) if (s[k] !== 3) fail('grown key: ' + s[k] + ' for ' + k.slice(0, 20));
    if (Object.keys(s).length !== (s === seen ? 5 : 55)) fail('keys ' + Object.keys(s).length);
  }
  // a key that grows after it was used
  let k = 'g' + more; const u = {}; for (let i = 0; i < 60; i++) { u[k] = i; k += i; if (u[k] !== undefined || k in u) fail('a longer key'); }
  let l = 'g' + more; for (let i = 0; i < 60; i++) { if (u[l] !== i) fail('grew ' + i + ': ' + u[l]); l = l + i; }
  if (Object.keys(u).length !== 60 || Object.keys(u)[2] !== 'g01') fail('order of grown keys');
}

// inherited values, on other objects of the same shape
{
  for (const name of Object.getOwnPropertyNames(Object.prototype)) {
    const k = name + more;
    if (k === '__proto__') continue;
    const want = Object.prototype[name];
    for (let i = 0; i < 4; i++) {
      const o = { x: i, [name + 'a']: 1 };
      o[k] = i;
      if (o[k] !== i || !own(o, k)) fail('own ' + k);
      const other = { x: i, [name + 'a']: 1 };
      if (get(other, k) !== want) fail('inherited ' + k);
      if (!has(other, k) || own(other, k)) fail('in ' + k);
    }
    const big = {}; for (let i = 0; i < 100; i++) big['k' + i] = i;
    if (get(big, k) !== want || !has(big, k) || own(big, k)) fail('dictionary ' + k);
    big[k] = 1; if (get(big, k) !== 1 || !own(big, k)) fail('dictionary, own ' + k);
    delete big[k]; if (get(big, k) !== want || !has(big, k)) fail('dictionary, deleted ' + k);
  }
  class Base { greet() { return 'base'; } } class Sub extends Base { constructor(x) { super(); this.x = x; } }
  const g = 'gre' + more + 'et';
  for (let i = 0; i < 4; i++) {
    const o = new Sub(i); o[g] = i; if (get(o, g) !== i) fail('own method');
    const other = new Sub(i); if (typeof get(other, g) !== 'function' || other[g]() !== 'base' || !has(other, g) || own(other, g)) fail('inherited method');
  }
  const proto = { shared: 1 }, s = 'sha' + more + 'red';
  for (let i = 0; i < 4; i++) { const o = Object.create(proto); o.x = 1; o[s] = 2; const p = Object.create(proto); p.x = 1; if (get(p, s) !== 1 || !has(p, s)) fail('Object.create'); }
  proto.shared = 3; { const p = Object.create(proto); p.x = 1; if (get(p, s) !== 3) fail('changed'); }
  delete proto.shared; { const p = Object.create(proto); p.x = 1; if (get(p, s) !== undefined || has(p, s)) fail('gone'); }
}

// getters, setters, proxies, other receivers
{
  const n = 'na' + more + 'me';
  const deep = { get name() { return get(this, n); }, set name(v) { set(this, n, v); } };
  for (const f of [ () => get(deep, n), () => set(deep, n, 1) ]) { let e; try { f(); } catch (x) { e = x; } if (!(e instanceof RangeError)) fail('no RangeError: ' + e); }
  let log = [];
  const p = new Proxy({ a: 1 }, { get(t, k) { log.push('get ' + String(k)); return t[k]; }, set(t, k, v) { log.push('set ' + String(k)); t[k] = v; return true; }, has(t, k) { log.push('has ' + String(k)); return k in t; }, deleteProperty(t, k) { log.push('delete ' + String(k)); return delete t[k]; }, getOwnPropertyDescriptor(t, k) { log.push('own ' + String(k)); return Object.getOwnPropertyDescriptor(t, k); } });
  for (const o of [ p, Object.create(p) ]) {
    log = []; eq(get(o, 'a' + more), 1, 'proxy'); eq(get(o, 'b' + more), undefined, 'proxy'); eq(('a' + more) in o, true, 'proxy in');
    if (o === p) { eq(Object.hasOwn(o, 'a' + more), true, 'proxy own'); eq(o.hasOwnProperty('zz' + more), false, 'proxy own'); eq(delete o['q' + more], true, 'proxy delete'); }
    set(o, 'c' + more, 3);
    eq(log.join(), o === p ? 'get a,get b,has a,own a,get hasOwnProperty,own zz,delete q,set c' : 'get a,get b,has a,set c', 'traps');
  }
  const key = { toString() { log.push('key'); return 'k' + more; } }, prim = { [Symbol.toPrimitive](h) { log.push(h); return 'k'; } };
  const o = {}; log = []; set(o, key, 1); eq(get(o, key), 1, 'object as a key'); set(o, prim, 2); eq(get(o, prim), 2, 'object as a key'); eq(key in o, true, 'in'); eq(delete o[prim], true, 'delete'); eq('k' + more in o, false, 'gone');
  eq(log.join(), 'key,key,string,string,key,string', 'conversions');
  // other receivers
  const arr = [ 1, 2, 3 ], str = 'text', f = function (a, b) {}, re = /x/g, ta = new Uint8Array(4), date = new Date(5), m = new Map([ [ 1, 2 ] ]), er = new Error('m');
  const len = 'len' + more + 'gth';
  for (let i = 0; i < 3; i++) {
    eq(get(arr, len), 3, 'array'); eq(get(str, len), 4, 'text'); eq(get(f, len), 2, 'function'); eq(get(f, n), 'f', 'function'); eq(get(re, 'last' + more + 'Index'), 0, 'regexp'); eq(get(ta, len), 4, 'typed array'); eq(get(er, 'mess' + more + 'age'), 'm', 'error');
    eq(get(arr, '1' + more), 2, 'array index as a text'); eq(get(str, '1' + more), 'e', 'text index'); eq(get(ta, '1' + more), 0, 'typed array index'); eq(get(date, 'getTime').call(date), 5, 'date');
    for (const x of [ arr, f, re, ta, date, m, er ]) { eq(get(x, 'extra' + i), undefined, 'none'); set(x, 'extra' + i, i); eq(get(x, 'extra' + i), i, 'own'); eq(('extra' + i) in x, true, 'in'); eq(Object.hasOwn(x, 'extra' + i), true, 'hasOwn'); eq(delete x['extra' + i], true, 'delete'); eq(('extra' + i) in x, false, 'gone'); }
  }
  set(arr, '5' + more, 6); eq(arr.length, 6, 'array index as a text'); set(arr, len, 2); eq(arr.join(), '1,2', 'length set'); set(re, 'last' + more + 'Index', 3); eq(re.lastIndex, 3, 'lastIndex');
  // class instances, private names, symbols, null prototypes
  class A { #p = 1; x = 1; static s = 5; get g() { return this.x + 1; } set g(v) { this.x = v; } m() { return this.#p; } }
  class B extends A { y = 2; get g() { return super['g' + more] * 10; } }
  for (let i = 0; i < 4; i++) {
    const a = new A, b = new B; eq(get(a, 'g' + more), 2, 'getter'); eq(get(b, 'g' + more), 20, 'getter of a subclass'); set(a, 'g' + more, 5); eq(a.x, 5, 'setter');
    let threw = false; try { (() => { 'use strict'; b['g' + more] = 1; })(); } catch (e) { threw = e instanceof TypeError; } eq(threw, true, 'getter only');
    eq(get(a, 'm' + more).call(a), 1, 'method'); eq(get(a, '#p' + more), undefined, 'private'); eq(('#p' + more) in a, false, 'private'); eq(get(A, 's' + more), 5, 'static'); eq(get(B, 's' + more), 5, 'static, inherited');
  }
  const bare = Object.create(null); eq(get(bare, 'toStr' + more + 'ing'), undefined, 'no prototype'); eq(get(bare, '__pro' + more + 'to__'), undefined, 'no prototype'); set(bare, '__pro' + more + 'to__', 7); eq(get(bare, '__pro' + more + 'to__'), 7, 'ordinary'); eq(Object.keys(bare).join(), '__proto__', 'ordinary');
  // the prototype changes
  const p1 = { v: 1 }, p2 = { v: 2 }, c = Object.create(p1), v = 'v' + more; for (let i = 0; i < 4; i++) eq(get(c, v), 1, 'p1'); Object.setPrototypeOf(c, p2); eq(get(c, v), 2, 'p2'); set(c, '__pro' + more + 'to__', p1); eq(get(c, v), 1, 'p1 again'); p1.v = 3; eq(get(c, v), 3, 'changed'); delete p1.v; eq(get(c, v), undefined, 'gone'); eq(v in c, false, 'gone');
  Object.setPrototypeOf(p1, { v: 9 }); eq(get(c, v), 9, 'higher up'); eq(v in c, true, 'higher up'); eq(Object.hasOwn(c, v), false, 'higher up');
  // a setter or a read-only key appears after additions were remembered
  const q = {}; const makes = () => { const o = Object.create(q); o.x = 1; o['n' + more] = 2; return o; }; for (let i = 0; i < 5; i++) eq(Object.keys(makes()).join(), 'x,n', 'added');
  Object.defineProperty(q, 'n', { set(v) { this.x = v; }, configurable: true }); eq(makes().x, 2, 'setter'); eq(Object.keys(makes()).join(), 'x', 'setter');
  Object.defineProperty(q, 'n', { value: 1, writable: false }); eq(Object.keys(makes()).join(), 'x', 'read-only'); delete q.n; eq(Object.keys(makes()).join(), 'x,n', 'again');
  // flags of single keys
  const fl = {}; for (let i = 0; i < 90; i++) fl['f' + i] = i; for (const o of [ fl, { f1: 1, f2: 2, f3: 3 } ]) {
    Object.defineProperty(o, 'f1', { writable: false }); Object.defineProperty(o, 'f2', { configurable: false }); Object.defineProperty(o, 'f3', { get() { return 'g'; }, set(v) { this.f4 = v; }, configurable: true });
    for (let i = 0; i < 3; i++) { set(o, 'f' + more + 1, 50); eq(get(o, 'f' + more + 1), 1, 'read-only'); eq(delete o['f' + more + 2], false, 'not configurable'); eq(get(o, 'f' + more + 2), 2, 'not configurable'); eq(get(o, 'f' + more + 3), 'g', 'getter'); set(o, 'f' + more + 3, i); eq(o.f4, i, 'setter'); }
    let threw = 0; (() => { 'use strict'; try { o['f' + more + 1] = 1; } catch (e) { threw += e instanceof TypeError; } try { delete o['f' + more + 2]; } catch (e) { threw += e instanceof TypeError; } })(); eq(threw, 2, 'strict');
    eq(delete o['f' + more + 1], true, 'read-only, deleted'); eq(('f' + more + 1) in o, false, 'read-only, deleted'); set(o, 'f' + more + 1, 8); eq(o.f1, 8, 'new again');
  }
}

// equal texts from somewhere else, and ones that differ in one place
{
  const dict = {}, table = {}, wide = {}, texts = [];
  for (let i = 0; i < 300; i++) { dict['k' + more + i] = i; table['k' + i] = i; wide['\u4e2d' + more + i] = i; }
  for (let n = 1; n < 26; n++) texts.push('abcdefghijklmnopqrstuvwxyz'.slice(0, n + more.length));
  for (const o of [ dict, table, wide ]) for (const t of texts) o[t] = t.length;
  const copies = texts.map(t => [ ...t ].map(c => c + more).join('')), others = copies.flatMap(t => [ ...t ].map((c, i) => t.slice(0, i) + 'Z' + more + t.slice(i + 1)));
  const same = copies.map(t => [ ...t ].join(more));
  for (let r = 0; r < 4; r++) for (const o of [ dict, table, wide ]) {
    for (const from of [ copies, same ]) for (const t of from) { eq(get(o, t), t.length + (r ? .5 : 0), 'equal text'); eq(t in o, true, 'equal text'); eq(own(o, t), true, 'equal text'); }
    for (const t of same) set(o, t, t.length + .5);
    for (const t of others) { eq(get(o, t), undefined, 'another text'); eq(t in o, false, 'another text'); eq(own(o, t), false, 'another text'); }
    for (let i = 0; i < 300; i += 7) { eq(get(o, (o === wide ? '\u4e2d' : 'k') + more + i), i, 'built'); eq(get(o, (o === wide ? '\u4e2e' : 'K') + more + i), undefined, 'built'); }
  }
  for (const o of [ dict, table, wide ]) for (let r = 0; r < 3; r++) {
    for (const t of same) { eq(delete o[t], true, 'delete'); eq(get(o, t), undefined, 'deleted'); eq(t in o, false, 'deleted'); }
    for (const t of copies) { eq(own(o, t), false, 'deleted'); set(o, t, r); }
    for (const t of same) eq(get(o, t), r, 'added again');
    eq(Object.keys(o).length, 300 + texts.length, 'added again'); eq(Object.keys(o).at(-1), texts.at(-1), 'added again');
  }
}

// more keys than there are short references to entries
{
  const d = {}, keys = []; for (let i = 0; i < 70000; i++) keys.push('k' + more + i);
  for (let r = 0; r < 2; r++) {
    for (let i = 0; i < keys.length; i++) set(d, keys[i], i + r);
    for (let i = keys.length - 1; i >= 0; i -= 7) eq(get(d, keys[i]), i + r, 'large');
    eq(Object.keys(d).length, keys.length, 'large');
    for (let i = r; i < keys.length; i += 2) eq(delete d[keys[i]], true, 'large, delete');
    for (let i = 0; i < keys.length; i += 3) { eq(get(d, keys[i]), i % 2 === r ? undefined : i + r, 'large, deleted'); eq(own(d, keys[i]), i % 2 !== r, 'large, deleted'); }
  }
}

// a frozen Object.prototype. keep this last
{
  const k = 'toStr' + more + 'ing', strictSet = (o, v) => { 'use strict'; o[k] = v; };
  const objects = () => { const d = {}; for (let i = 0; i < 100; i++) d['k' + more + i] = i; return [ d, { q: 1 }, JSON.parse('{"q":1}') ]; };
  for (let r = 0; r < 3; r++) for (const o of objects()) { set(o, k, r); eq(get(o, k), r, 'not frozen'); eq(own(o, k), true, 'not frozen'); }
  Object.freeze(Object.prototype);
  for (let r = 0; r < 3; r++) for (const o of objects()) {
    set(o, k, r); eq(own(o, k), false, 'frozen'); eq(get(o, k), Object.prototype.toString, 'frozen');
    let e; try { strictSet(o, r); } catch (x) { e = x; } eq(e instanceof TypeError, true, 'frozen, strict');
    set(o, 'new' + more, r); eq(get(o, 'new' + more), r, 'frozen, another key');
  }
}
