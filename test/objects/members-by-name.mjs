// members under names only known at run time
const said = [], say = (...a) => { said.push(a.map(x => x === null ? 'null' : typeof x === "bigint" ? x + "n" : typeof x === "object" ? JSON.stringify(x, (k, v) => typeof v === "bigint" ? v + "n" : v) : String(x)).join(' ')); };
const out = [], put = (...x) => out.push(x.map(y => typeof y === 'symbol' ? y.toString() : typeof y === 'function' ? 'fn ' + y.name : JSON.stringify(y) ?? 'undefined').join(' '));
const late = process.argv.length === 2, pick = (a, b) => late ? a : b;
const tag = Symbol('tag');
// takes the place of what is known
{
  const make = (k, v) => ({ a: 1, b: 'two', [k]: v, c: true });
  for (const [ k, v ] of [ [ 'a', 'A' ], [ 'b', 2 ], [ 'c', 'lost' ], [ 'd', null ], [ 5, 'five' ], [ -1, 'minus' ], [ tag, 'sym' ], [ 'a', undefined ], [ '__proto__', { x: 9 } ], [ null, 'null' ], [ 1.5, 'half' ], [ true, 'yes' ] ]) {
    const o = make(k, v);
    put(o, o.a, o.b, o.c, o.d, o[k], Object.keys(o), o.x, Object.getPrototypeOf(o) === Object.prototype);
  }
}
// like reducers do
{
  let state = { items: 0, name: 'n' };
  for (const [ k, v ] of [ [ 'items', 1 ], [ 'name', 'm' ], [ 'more', [ 1 ] ], [ 'items', 'text' ] ]) state = { ...state, [k]: v };
  put(state, state.items, state.name, state.more);
  const without = ({ [pick('items', 'name')]: gone, ...rest }) => [ gone, rest ];
  put(without(state));
  const nested = { ...state, list: { ...state.list, [pick('id', 'x')]: { done: false } } };
  put(nested, nested.list.id.done);
}
// methods, getters and setters
{
  const base = { hello() { return 'base ' + this.who; } };
  const o = { __proto__: base, who: 'o', [pick('hello', 'x')]() { return 'over ' + super.hello(); }, get [pick('who2', 'y')]() { return this.who + '!'; }, set [pick('who2', 'y')](v) { this.who = v; }, [pick('fn', 'z')]: () => 1, [pick('gen', 'z')]: function* () { yield 1; yield 2; }, async [pick('later', 'z')]() { return 3; } };
  put(o.hello(), o.who2, o.fn(), o.fn, o.hello, [ ...o.gen() ], o.later);
  o.who2 = 'new';
  put(o.who, o.who2, Object.keys(o));
  o.later().then(x => say('later', x));
  // over a field that is there
  const p = { v: 1, get [pick('v', 'w')]() { return 'got'; } };
  put(p.v, Object.keys(p), p);
  const q = { get v() { return 'first'; }, [pick('v', 'w')]: 'second' };
  put(q.v, q);
  q.v = 3;
  put(q.v);
}
// classes
{
  let n = 0;
  class A {
    plain = 1;
    [pick('plain', 'other')] = 'computed';
    [pick('late', 'other')] = ++n;
    [pick(tag, 'other')] = 's';
    [pick('none', 'other')];
    static [pick('count', 'x')] = 10;
    static [pick('make', 'x')](...a) { return new this(...a); }
    static get [pick('lazy', 'x')]() { return this.count + 1; }
    static set [pick('lazy', 'x')](v) { this.count = v; }
    [pick('method', 'x')](x) { return [ this.plain, x ]; }
    get [pick('size', 'x')]() { return this.late * 2; }
    [pick('toString', 'x')]() { return 'an A'; }
    known() { return this.method(this.size); }
  }
  class B extends A { [pick('method', 'x')](x) { return [ 'B', ...super.method(x) ]; } static [pick('make', 'x')]() { return [ super.make(), 'from B' ]; } get [pick('size', 'x')]() { return super.size + 1; } }
  const a = new A(), b = new B(), c = A.make();
  put(a, a.plain, a.late, a[tag], 'none' in a, a.none, A.count, A.lazy, a.method(1), a.size, `${a}`, a.known());
  A.lazy = 20;
  put(A.count, A.lazy, c instanceof A, c.late, b.method(2), b.size, B.make()[1], b.known(), String(b), Object.keys(b), Object.keys(A), Object.getOwnPropertyNames(A.prototype).sort());
  put(typeof A.prototype.method, typeof B.make, typeof Object.getOwnPropertyDescriptor(A.prototype, pick('size', 'x')).get, A.name, A.length);
  try { new a.method(1); } catch (e) { put(e instanceof TypeError); }
}
// what the language asks for
{
  const o = { n: 3, [pick(Symbol.iterator, 'x')]: function* () { for (let i = 0; i < this.n; i++) yield i; }, [pick(Symbol.toPrimitive, 'x')](hint) { return hint === 'number' ? 42 : hint; }, [pick(Symbol.toStringTag, 'x')]: 'Tagged' };
  put([ ...o ], Math.max(...o), `${o}`, +o, o + '', Object.prototype.toString.call(o));
  const j = { a: 1, [pick('toJSON', 'x')]() { return { was: this.a }; } };
  put(j, [ j ], { j });
  const v = { [pick('valueOf', 'x')]: () => 7, [pick('toString', 'x')]: () => 'text' };
  put(v * 2, `${v}`, v + 1, v > 6);
  class E { static [pick(Symbol.hasInstance, 'x')](x) { return x === 5; } }
  put(5 instanceof E, 6 instanceof E, new E() instanceof E);
  const t = { [pick('then', 'x')](f) { f('resolved'); } };
  (async () => say('awaited', await t))();
  Promise.resolve(t).then(x => say('then', x));
}
// fields of arrays, names of functions
{
  class L extends Array { [pick('extra', 'x')] = 'e'; }
  const l = new L();
  put(l.length, l.extra, l[1], l instanceof Array, [ ...l ]);
  const f = { [pick('a b', 'x')]: () => {}, [pick(tag, 'x')]: function () {}, [pick('k', 'x')]: class {}, [pick('named', 'x')]: function own() {} };
  put(Object.values(f), f[tag], f.k, f.named);
  class N { static [pick('name', 'x')] = 'other name'; }
  put(N.name, N.length);
  try { class P { static [pick('prototype', 'x')]() {} } put(P); } catch (e) { put(e instanceof TypeError); }
}
// goes on to unknown code
{
  const seen = new Map(), keep = o => { seen.set(o, Object.entries(o)); return o; };
  const o = keep({ x: 1, [pick('x', 'y')]: 2 });
  o.x++;
  o[pick('y', 'x')] = 'why';
  put(o, seen.get(o), o.x, o.y);
  const list = [ 'p', 'q' ].map((k, i) => ({ [k]: i, k })), back = JSON.parse(JSON.stringify(list));
  put(list, back, list[1].q, list[0].q, list[0].p, structuredClone(list));
}
// static ones, each class with only one of them
{
  const other = Symbol.for('other');
  class A { static [pick(other, 'y')] = 'static'; }
  class B { static [pick(tag, 'y')] = 'static'; }
  class C { static [pick('x', 'y')] = 'static'; }
  class D { static [pick('m', 'n')]() { return 'method'; } }
  class E { }
  E[pick(other, 'y')] = 'later';
  put(A[other], B[tag], Object.getOwnPropertySymbols(B).length, C.x, C.y, D.m(), D.n, E[other]);
}
say(out.join('\n'));

const want = [
  "{\"a\":\"A\",\"b\":\"two\",\"c\":true} \"A\" \"two\" true undefined \"A\" [\"a\",\"b\",\"c\"] undefined true\n{\"a\":1,\"b\":2,\"c\":true} 1 2 true undefined 2 [\"a\",\"b\",\"c\"] undefined true\n{\"a\":1,\"b\":\"two\",\"c\":true} 1 \"two\" true undefined true [\"a\",\"b\",\"c\"] undefined true\n{\"a\":1,\"b\":\"two\",\"d\":null,\"c\":true} 1 \"two\" true null null [\"a\",\"b\",\"d\",\"c\"] undefined true\n{\"5\":\"five\",\"a\":1,\"b\":\"two\",\"c\":true} 1 \"two\" true undefined \"five\" [\"5\",\"a\",\"b\",\"c\"] undefined true\n{\"a\":1,\"b\":\"two\",\"-1\":\"minus\",\"c\":true} 1 \"two\" true undefined \"minus\" [\"a\",\"b\",\"-1\",\"c\"] undefined true\n{\"a\":1,\"b\":\"two\",\"c\":true} 1 \"two\" true undefined \"sym\" [\"a\",\"b\",\"c\"] undefined true\n{\"b\":\"two\",\"c\":true} undefined \"two\" true undefined undefined [\"a\",\"b\",\"c\"] undefined true\n{\"a\":1,\"b\":\"two\",\"__proto__\":{\"x\":9},\"c\":true} 1 \"two\" true undefined {\"x\":9} [\"a\",\"b\",\"__proto__\",\"c\"] undefined true\n{\"a\":1,\"b\":\"two\",\"null\":\"null\",\"c\":true} 1 \"two\" true undefined \"null\" [\"a\",\"b\",\"null\",\"c\"] undefined true\n{\"a\":1,\"b\":\"two\",\"1.5\":\"half\",\"c\":true} 1 \"two\" true undefined \"half\" [\"a\",\"b\",\"1.5\",\"c\"] undefined true\n{\"a\":1,\"b\":\"two\",\"true\":\"yes\",\"c\":true} 1 \"two\" true undefined \"yes\" [\"a\",\"b\",\"true\",\"c\"] undefined true\n{\"items\":\"text\",\"name\":\"m\",\"more\":[1]} \"text\" \"m\" [1]\n[\"text\",{\"name\":\"m\",\"more\":[1]}]\n{\"items\":\"text\",\"name\":\"m\",\"more\":[1],\"list\":{\"id\":{\"done\":false}}} false\n\"over base o\" \"o!\" 1 fn fn fn hello [1,2] fn later\n\"new\" \"new!\" [\"who\",\"hello\",\"who2\",\"fn\",\"gen\",\"later\"]\n\"got\" [\"v\"] {\"v\":\"got\"}\n\"second\" {\"v\":\"second\"}\n3\n{\"plain\":\"computed\",\"late\":1} \"computed\" 1 \"s\" true undefined 10 11 [\"computed\",1] 2 \"an A\" [\"computed\",2]\n20 21 true 3 [\"B\",\"computed\",2] 5 \"from B\" [\"B\",\"computed\",5] \"an A\" [\"plain\",\"late\",\"none\"] [\"count\"] [\"constructor\",\"known\",\"method\",\"size\",\"toString\"]\n\"function\" \"function\" \"function\" \"A\" 0\ntrue\n[0,1,2] 2 \"string\" 42 \"default\" \"[object Tagged]\"\n{\"was\":1} [{\"was\":1}] {\"j\":{\"was\":1}}\n14 \"text\" 8 true\ntrue false false\n0 \"e\" undefined true []\n[null,null,null] fn [tag] fn k fn own\n\"other name\" 0\ntrue\n{\"x\":3,\"y\":\"why\"} [[\"x\",2]] 3 \"why\"\n[{\"p\":0,\"k\":\"p\"},{\"q\":1,\"k\":\"q\"}] [{\"p\":0,\"k\":\"p\"},{\"q\":1,\"k\":\"q\"}] 1 undefined 0 [{\"p\":0,\"k\":\"p\"},{\"q\":1,\"k\":\"q\"}]\n\"static\" \"static\" 1 \"static\" undefined \"method\" undefined \"later\"",
  'later 3',
  'awaited resolved',
  'then resolved'
];
setTimeout(() => {
  want.forEach((x, i) => { if (said[i] !== x) throw new Error(`line ${i + 1}: ${said[i]} instead of ${x}`); });
}, 50);
