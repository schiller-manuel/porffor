// functions that add to a text and give it: calls that do nothing with what they get add to it in place, for all others it stays
const count = Number(process.argv[30] ?? 9);
const never = () => Math.random() > 2;
const any = x => JSON.parse(never() ? '1' : 'null') ?? x;
const eq = (a, b, what) => { if (a !== b) throw new Error(`${what}: ${JSON.stringify(a)} instead of ${JSON.stringify(b)}`); };
const upTo = (n, f) => Array.from({ length: n }, (_, i) => f(i)).join('');
const list = Array.from({ length: count }, (_, i) => i + ';'), all = list.join('');

let top = '';
list.forEach(x => top += x);
eq(top, all, 'a variable of the program');

// variables
{
  const each = l => { let s = ''; l.forEach(x => s += x); return s; };
  eq(each(list), all, 'forEach');
  eq(each(list.map(x => x + 'ж')), upTo(count, i => i + ';ж'), 'wide');

  const both = l => { let s = ''; const add = x => s += x, seen = []; for (const x of l) { add(x); seen.push(add('|')); add('-'); } return seen.join(' ') + s; };
  eq(both([ 'a', 'b' ]), 'a| a|-b|a|-b|-', 'used by some calls');

  const ways = (l, n) => {
    let s = '', more = null;
    const add = x => s += x, last = x => { const r = add(x); return 1; };
    for (const x of l) { n && add(x); n ? add('a') : add('b'); add('c'), last('d'); void add('e'); more?.(x); more = add; if (n > 3) { add('f'); } n--; }
    return s;
  };
  eq(ways([ '1', '2', '3' ], 2), '1acde2acde2bcde3', 'where a value is dropped');

  const through = l => { let s = ''; const add = x => s += x, put = x => add(x + '.'), line = x => put(x) + '\n', emit = x => x ? put(x) : add('-'); l.forEach(x => emit(x)); emit(''); const r = line('l'); l.forEach(x => { line(x); }); return r + s; };
  eq(through([ 'a', 'b' ]), 'a.b.-l.\na.b.-l.a.b.', 'handed on');

  const conditions = l => { let s = ''; l.forEach(x => x !== 'b' && (s += x)); l.forEach(x => x === 'b' ? s += x : 0); l.forEach((x, i) => i ? s += x : s += i); return s; };
  eq(conditions([ 'a', 'b', 'c' ]), 'acb0bc', 'under conditions');

  const number = l => { let n = 0, m = 1; l.forEach(x => n += x); l.forEach((x, i) => m += i > 1 ? 't' : x); return n + ',' + m; };
  eq(number([ 1, 2, 3, 4 ]), '10,4tt', 'numbers');

  const seen = l => { let s = ''; const keep = []; l.forEach(x => { if (s.length % 4) keep.push(s); return s += x; }); return keep.join('|') + s; };
  eq(seen([ 'aa', 'b', 'cc', 'ddd' ]), 'aa|aab|aabccaabccddd', 'kept before');

  const walk = n => { let s = ''; const go = n => n ? (go(n - 1), s += n) : s += 'e', down = n => n ? down(n - 1) : s += 'd'; go(n); down(n); return go(1) + down(2) + s; };
  eq(walk(3), 'e123de1' + 'e123de1d' + 'e123de1d', 'calls itself');

  const turns = n => { let s = ''; const a = n => n ? b(n - 1) : s += 'a', b = n => n ? a(n - 1) : s += 'b'; a(n); b(n); return a(1) + s; };
  eq(turns(3), 'babbab', 'call each other');

  const makes = () => { let s = ''; return { add: x => s += x, get: () => s }; };
  const one = makes(), two = makes();
  for (let i = 0; i < count; i++) { one.add(i); two.add(i % 2 ? 'x' : one.get().length); }
  eq(one.get() + two.get(), upTo(count, i => i) + upTo(count, i => i % 2 ? 'x' : i + 1), 'closures');
}

// what gets the value
{
  let s = '';
  const add = x => s += x;
  eq(list.map(x => s += x).join(), list.map((_, i) => list.slice(0, i + 1).join('')).join(), 'map');
  eq(s, all, 'after map');
  s = '';
  eq(list.filter(x => s += x).length, count, 'filter');
  eq([ 'c', 'a', 'b' ].sort((x, y) => (s += x + y, x < y ? -1 : 1)).join(''), 'abc', 'sort');
  s = '';
  eq('a-b-c'.replace(/-/g, m => s += m), 'a-b--c', 'replace');
  s = '';
  eq(JSON.stringify({ a: 1, b: { c: 2 } }, (k, v) => (add(k), v)), '{"a":1,"b":{"c":2}}', 'JSON.stringify');
  eq(s, 'abc', 'the keys');
  s = '';
  new Map([ [ 'a', 1 ], [ 'b', 2 ] ]).forEach((v, k) => s += k + v);
  new Set([ 'c', 'd' ]).forEach(x => s += x);
  new Uint8Array([ 7, 8 ]).forEach(x => s += x);
  (function () { Array.prototype.forEach.call(arguments, x => s += x); })('e', 'f');
  eq(s, 'a1b2cd78ef', 'other lists');
}

// what calls back does something with it, whatever happens with its own result
{
  let s = '';
  const l = [ 3, 1, 2 ], up = [ 3, 1, 2 ];
  l.sort((x, y) => s += x > y ? 1 : 2);
  up.sort(() => 1);
  eq(l.join() + up.join(), up.join() + up.join(), 'sort');
  let t = '-';
  const down = [ 1, 2, 3 ];
  down.sort(() => t += 1);
  eq(down.join(), '3,2,1', 'a negative number');
  const empty = [];
  [ 'a', '', 'b' ].some(x => { empty.push(x); return t = t.slice(0, 0) + x; });
  eq(empty.length, 1, 'some');
  let u = '';
  [ '', '', 'c', 'd' ].find(x => u += x);
  [ 'e', 'f' ].every(x => u += x);
  eq(u, 'cef', 'find and every');
}

// parts of texts
{
  const text = 'abcdefghij'.repeat(count);
  let s = '';
  const long = x => x.length > 2 ? s += x : s += '-', put = x => s += x;
  for (let i = 0; i < 3; i++) { long(text.slice(i, i + i % 3 + 1)); put(text.slice(i, i + 3)); put(text.slice(1, 4).trim()); }
  eq(s + long(text.slice(0, 3)).length + put(text.slice(3, 6)).length, '-abcbcd-bcdbcdcdecdebcd' + 26 + 29, 'of a variable');
  class Out {
    constructor() { this.s = ''; }
    add(x) { if (x.charCodeAt(0) === 98) return this.s += '!'; return this.s += x; }
    line(x) { return this.add(x.trim()); }
  }
  const o = new Out();
  for (let i = 0; i < 3; i++) { o.add(text.slice(i, i + 4)); o.line(text.substring(i, i + 2)); }
  eq(o.s + o.add(text.slice(4, 6)).length, 'abcdab!!cdefcd' + 16, 'of a field');
}

// other ways to call
{
  let s = '';
  const add = x => s += x, kept = [];
  for (let i = 0; i < 3; i++) { add.call(null, i); add.apply(null, [ 'a' ]); add.apply(null); add.bind(null)('b'); kept.push(add.call(null, 'c'), add.apply(null, [ 'd' ])); Reflect.apply(add, null, [ 'e' ]); }
  eq(s, upTo(3, i => i + 'aundefinedbcde'), 'call and apply');
  eq(kept[2], '0aundefinedbcde1aundefinedbc', 'what call gave');
  any(add)('z');
  eq(any(add)('y'), s, 'unknown callers');
  eq(s.slice(-3), 'ezy', 'what they added');

  s = '';
  function F(x) { s += x; return s += '.'; }
  const o = new F('n');
  F('f');
  eq(typeof o + F('g') + s, 'objectn.f.g.n.f.g.', 'new');

  s = '';
  const own = function () { return s += 'o'; }, get = { own };
  Object.defineProperty(get, 'read', { get: own });
  get.own(); get.read; get.own();
  eq(get.read + get.own() + s, 'o'.repeat(4 + 5 + 5), 'a getter and a method');
}

// calls that run other code on the way
{
  let s = '', t = '';
  const add = x => s += x;
  const o = { toString: () => t += 't', get add() { t += 'g'; return add; }, get text() { return t += 'x'; } };
  for (let i = 0; i < 3; i++) { add(o); o.add(i); add(o.text); add(add('!')); }
  eq(t, 'tgx'.repeat(3), 'what runs on the way');
  let want = '', u = '';
  for (let i = 0; i < 3; i++) { u += 't'; want += u; u += 'g'; want += i; u += 'x'; want += u; want += '!'; want += want; }
  eq(s, want, 'what it gave');

  const inside = { s: '', add(x) { return this.s += x; } };
  const twice = { toString() { inside.add('('); return inside.add(')'); } };
  inside.add(twice); inside.add('-'); inside.add(twice);
  eq(inside.s, '()' + '-' + '()-()', 'adds to the same text');
}

// properties
{
  class Out {
    #p = '';
    static all = '';
    constructor() { this.s = ''; }
    add(x) { return this.s += x; }
    hidden(x) { return this.#p += x; }
    get p() { return this.#p; }
    static add(x) { return Out.all += x; }
    line(x) { return this.add(x + '\n'); }
  }
  class More extends Out { add(x) { return super.add(`<${x}>`); } }
  const run = l => {
    const o = new Out(), m = new More();
    for (const x of l) { o.add(x); m.add(x); o.hidden(x); Out.add(x); o.line(x); m.line(x); }
    return [ o.s, m.s, o.p, Out.all, o.add('e'), m.add('e'), o.hidden('e'), Out.add('e') ].join('|');
  };
  eq(run([ 'a', 'b' ]), 'aa\nbb\n|<a><a\n><b><b\n>|ab|ab|aa\nbb\ne|<a><a\n><b><b\n><e>|abe|abe', 'fields');

  // an object that stays in its function
  const local = l => { const o = { s: '', n: 0, add(x) { this.n++; return this.s += x; } }; for (const x of l) o.add(x); return o.s + o.n; };
  eq(local(list), all + count, 'an object of its own');

  const put = (o, x) => o.s += x, fills = (o, l) => l.forEach(x => o.s += x);
  const given = l => { const o = { s: '' }; for (const x of l) put(o, x); fills(o, l); return o.s + put({ s: 'b' }, 'c'); };
  eq(given(list), all + all + 'bc', 'an object it gets');

  const unknown = any({ s: '', l: [ '', '' ] });
  const at = (o, i, x) => o.l[i] += x, key = (o, k, x) => o[k] += x;
  for (let i = 0; i < count; i++) { put(unknown, i); at(unknown, i & 1, i); key(unknown, any('s'), ','); }
  eq(unknown.s, upTo(count, i => i + ','), 'an unknown object');
  eq(unknown.l.join(), [ 0, 1 ].map(k => upTo(count, i => i % 2 === k ? i : '')).join(), 'elements');
  eq(put(unknown, 'e') + key(unknown, 's', 'f'), unknown.s.slice(0, -1) + unknown.s, 'and what was given');

  const typed = [ '', '' ];
  for (let i = 0; i < count; i++) (x => typed[i & 1] += x)(i);
  eq(typed.join(), unknown.l.join(), 'elements of a list');
}

// ends early
{
  let s = '', n = 0;
  const l = [ { x: 'a' }, { x: 'b' }, null, { x: 'c' } ];
  try { l.forEach(o => s += o.x); } catch (e) { s += '!'; }
  eq(s, 'ab!', 'throws');
  const tries = x => { try { return s += x; } finally { n++; } }, catches = x => { try { return s += x.y.z; } catch { return s += '?'; } };
  tries('c'); catches({}); catches({ y: { z: 'd' } });
  eq(s + n + tries('e') + catches(null), 'ab!c?d1ab!c?deab!c?de?', 'try');
}

// functions that stop on the way
{
  let s = '';
  const add = async x => s += x, slow = async x => { await null; return s += x; }, hands = async x => one(x), one = x => s += x;
  const gives = function* () { yield s += 'g'; return s += 'h'; };
  const run = async () => {
    add('a'); slow('b'); hands('c');
    eq(await add('d'), 'acd', 'async');
    eq(await hands('e'), 'acdbe', 'handed on by one');
    gives().next(); const g = gives(); g.next();
    eq(g.next().value, 'acdbeggh', 'a generator');
    Promise.resolve('p').then(x => s += x);
    eq(await Promise.resolve('q').then(x => s += x), 'acdbegghpq', 'then');
    await one('r');
    eq(s, 'acdbegghpqr', 'awaited');
    console.log('ok');
  };
  run();
}
