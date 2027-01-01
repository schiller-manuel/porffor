// frozen objects nothing writes keep their layout, the others refuse it
const said = [], say = (...a) => { said.push(a.map(x => x === null ? 'null' : typeof x === "bigint" ? x + "n" : typeof x === "object" ? JSON.stringify(x, (k, v) => typeof v === "bigint" ? v + "n" : v) : String(x)).join(' ')); };
const none = Object.freeze({}), loose = Object.freeze({ loose: true }), sealed = Object.seal({ n: 1, s: 'x' }), closed = Object.preventExtensions({ n: 1 });
const parse = o => !o ? none : typeof o !== 'object' ? loose : o;
let n = 0;
for (let i = 0; i < 9; i++) for (const o of [ undefined, true, { includePrerelease: true }, { loose: i > 4 } ]) { const p = parse(o); if (p.loose) n++; if (p.includePrerelease) n += 100; }
say(n, Object.isFrozen(loose), Object.isFrozen(none), Object.isSealed(sealed), Object.isExtensible(closed));
const no = f => { try { f(); return 'done'; } catch (e) { return e.name; } };
const table = Array.from({ length: 6 }, (_, i) => Object.freeze({ id: i, name: 'n' + i }));
const [ a, b ] = [ Object.freeze({ x: 1, y: 2 }), Object.freeze({ x: 3, y: 4 }) ];
say(table.map(x => x.name + x.id).join(), a.x + b.y);
const w1 = Object.freeze({ x: 1 }), w2 = Object.freeze({ x: 1 }), w3 = Object.freeze({ x: 1 }), w4 = Object.seal({ x: 1 }), w5 = Object.preventExtensions({ x: 1 }), w6 = Object.freeze({ x: 1 }), w7 = Object.freeze({ x: 1 }), w8 = Object.freeze({});
const key = [ 'x', 'y' ][n % 2];
say(no(() => { w1.x = 2; }), no(() => { w2.y = 2; }), no(() => { w3[key] = 5; }), no(() => { w4.x = 2; }), no(() => { w4.y = 2; }), no(() => { delete w4.x; }), no(() => { w5.x = 3; }), no(() => { w5.y = 3; }),
  no(() => { delete w5.x; }), no(() => { delete w6.x; }), no(() => { Object.defineProperty(w7, 'x', { value: 3 }); }), no(() => { Object.defineProperty(w7, 'z', { value: 3 }); }), no(() => { w8.q = 1; }), no(() => { Object.assign(w8, { q: 1 }); }));
say(JSON.stringify([ w1, w2, w3, w4, w5, w6, w7, w8 ]));
const base = Object.freeze({ kind: 'base', get twice() { return 2; } }), kid = Object.create(base);
say(no(() => { kid.kind = 'kid'; }), no(() => { kid.other = 1; }), kid.kind, kid.other, base.twice);
say(JSON.stringify(Object.getOwnPropertyDescriptor(a, 'x')), no(() => Object.setPrototypeOf(b, {})), Object.keys(a).join(), JSON.stringify({ ...a, z: 1 }));
class Point { constructor(x) { this.x = x; } get double() { return this.x * 2; } }
const p = Object.freeze(new Point(4)), q = new Point(5);
q.x = 6;
say(p.double, q.double, no(() => { p.x = 5; }), p.x, p instanceof Point);
const mixed = i => i % 2 ? Object.freeze([ 1, 2 ]) : [ 3 ], froze = Object.freeze([ 1, 2, 3 ]);
say(no(() => { froze.push(4); }), no(() => { froze[0] = 4; }), no(() => { froze.length = 0; }), froze.join(), no(() => mixed(1).push(1)), no(() => mixed(2).push(1)));

const want = [
  '913 true true true false',
  'n00,n11,n22,n33,n44,n55 5',
  'TypeError TypeError TypeError done TypeError TypeError done TypeError done TypeError TypeError TypeError TypeError TypeError',
  '[{"x":1},{"x":1},{"x":1},{"x":2},{},{"x":1},{"x":1},{}]',
  'TypeError done base 1 2',
  '{"value":1,"writable":false,"enumerable":true,"configurable":false} TypeError x,y {"x":1,"y":2,"z":1}',
  '8 12 TypeError 4 true',
  'TypeError TypeError TypeError 1,2,3 TypeError done'
];
want.forEach((x, i) => { if (said[i] !== x) throw new Error(`line ${i + 1}: ${said[i]} instead of ${x}`); });
