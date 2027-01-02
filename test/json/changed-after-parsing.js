// what JSON.parse gave gets functions, getters and other prototypes from the program
const said = [];
const say = (...x) => { said.push(x.map(String).join(' ')); };
const tried = f => { try { const r = f(); return typeof r === 'object' && r !== null ? JSON.stringify(r) : typeof r + ' ' + String(r); } catch (e) { return e.constructor.name; } };
const text = '{"list": [1, 2, 3], "name": "n", "inner": {"count": 4}, "none": null}';
const later = x => process.argv.length > 99 ? null : x;

{ // functions under a known name
  const o = JSON.parse(text);
  say(tried(() => o.area()));
  o.area = function (x) { return this.inner.count * x; };
  say(tried(() => o.area(2)), tried(() => o.name.area(2)), tried(() => o.list.area(2)));
  o.inner.map = f => f('mine');
  say([ o.list, o.inner ].map(x => tried(() => x.map(y => y + '!'))).join(' '));
}
{ // and under one only known at runtime
  const o = JSON.parse(text), key = later('ar') + 'ea';
  o[key] = x => x + 1;
  say(tried(() => o.area(5)), tried(() => o.other(5)), tried(() => o[key](6)));
  o.list[later(1)] = x => x + 2;
  say(o.list.map(f => tried(() => f(1))).join(' '));
}
{ // getters
  const o = JSON.parse(text);
  let asked = 0;
  Object.defineProperty(o, 'made', { get() { asked++; return x => x * 3; }, configurable: true });
  say(tried(() => o.made(2)), asked);
  Object.defineProperty(o, 'name', { get() { asked++; return this.list; } });
  say(tried(() => o.name.map(x => x + 1)), asked);
  Object.defineProperty(o, later('list'), { get() { asked++; return { map: () => 'got' }; } });
  say(tried(() => o.list.map(x => x)), asked);
  Object.defineProperty(o.inner, 'toString', { value: () => 'inner text' });
  say(`${o.inner}`, o.inner + '', tried(() => o.inner.toString()));
}
{ // other prototypes
  class Shape { constructor() { this.sides = 3; } area(x) { return this.inner.count + x; } get twice() { return this.list.length * 2; } map(f) { return [ f(this.name) ]; } }
  const o = JSON.parse(text);
  say(tried(() => o.area(1)));
  Object.setPrototypeOf(o, Shape.prototype);
  say(tried(() => o.area(1)), o.twice, tried(() => o.map(x => x + x)), o instanceof Shape);
  const p = JSON.parse(text);
  p.__proto__ = { hello() { return 'hello ' + this.name; } };
  say(tried(() => p.hello()), tried(() => p.area(1)));
  class List extends Array { sum() { let r = 0; for (const x of this) r += x; return r; } }
  const q = JSON.parse(text);
  Object.setPrototypeOf(q.list, List.prototype);
  say(tried(() => q.list.sum()), tried(() => q.name.sum()), q.list.map(x => x) instanceof List);
  const made = Object.assign(new Shape(), JSON.parse(text));
  say(tried(() => made.area(10)), made.twice, made.sides);
  const list = JSON.parse('[1, "two"]');
  list.push(made, new Shape(), [ 5 ], x => x);
  say(list.map(x => tried(() => x.area(20))).join(' '), list.map(x => tried(() => x.map(y => typeof y))).join(' '), list.map(x => tried(() => x(7))).join(' '));
}
{ // copies hold the same
  const o = JSON.parse(text), copy = { ...o }, deep = structuredClone(o), assigned = Object.assign({}, o, { extra: () => 1 });
  o.list.push(() => 'pushed');
  say(tried(() => copy.list.at(-1)()), tried(() => deep.list.at(-1)()), tried(() => assigned.extra()), tried(() => copy.extra()), tried(() => assigned.list.map(x => typeof x)));
  const { list, ...rest } = o;
  say(tried(() => rest.inner.count.toFixed(1)), tried(() => rest.name.toUpperCase()), tried(() => rest.none.x), Object.keys(rest).join());
  const [ first, ...others ] = list;
  say(first, others.map(x => typeof x).join(), tried(() => others[2]()));
}
{ // read only, cut and with gaps
  const o = JSON.parse(text);
  Object.freeze(o.list);
  say(tried(() => o.list.push(4)), tried(() => { 'use strict'; o.list[0] = 5; return o.list[0]; }), tried(() => o.list.map(x => x * 2)), tried(() => o.list.slice(1)));
  const l = JSON.parse('[1, 2, 3, 4, 5]');
  delete l[1];
  let n = 0;
  l.forEach(() => n++);
  say(n, tried(() => l.map(x => x)), 1 in l, l[1], tried(() => l[1].x), tried(() => l.length));
  l.length = 3;
  l[5] = 'six';
  say(l.length, l.join('-'), tried(() => l.filter(() => true)), tried(() => l[4].toFixed()));
  delete o.inner.count;
  say(o.inner.count, tried(() => o.inner.count.toFixed()), JSON.stringify(o));
}
{ // with a function that looks at each
  const o = JSON.parse(text, (k, v) => typeof v === 'number' ? () => v : v);
  say(o.list.map(f => f()).join(), o.inner.count());
  const p = JSON.parse(text, function (k, v) { return Array.isArray(v) ? new Set(v) : v; });
  say(p.list.has(2), p.list.size, tried(() => p.list.map(x => x)));
}
{ // what isn't JSON
  for (const t of [ '', '{', '[1,]', 'undefined', '{"a":1,}', '01', '"\n"', undefined, null, {}, [ 1 ], 5, { toString: () => '[6]' } ]) say(tried(() => JSON.parse(t)));
  say(tried(() => JSON.parse()), tried(() => JSON.parse(Symbol('s'))), tried(() => JSON.parse(5n)), tried(() => JSON.parse({ toString() { throw new RangeError('own'); } })));
}

const want = [
  'TypeError',
  'number 8 TypeError TypeError',
  '["1!","2!","3!"] string mine!',
  'number 6 TypeError number 7',
  'TypeError number 3 TypeError',
  'number 6 1',
  '[2,3,4] 2',
  'string got 3',
  'inner text inner text string inner text',
  'TypeError',
  'number 5 6 ["nn"] true',
  'string hello n TypeError',
  'number 6 TypeError true',
  'number 14 6 3',
  'TypeError TypeError number 24 TypeError TypeError TypeError TypeError TypeError ["string"] ["undefined"] ["number"] TypeError TypeError TypeError TypeError TypeError TypeError number 7',
  'string pushed TypeError number 1 TypeError ["number","number","number","function"]',
  'string 4.0 string N TypeError name,inner,none',
  '1 number,number,function string pushed',
  'TypeError TypeError [2,4,6] [2,3]',
  '4 [1,null,3,4,5] false undefined TypeError number 5',
  '6 1--3---six [1,3,"six"] TypeError',
  'undefined TypeError {"list":[1,2,3],"name":"n","inner":{},"none":null}',
  '1,2,3 4',
  'true 3 TypeError',
  'SyntaxError',
  'SyntaxError',
  'SyntaxError',
  'SyntaxError',
  'SyntaxError',
  'SyntaxError',
  'SyntaxError',
  'SyntaxError',
  'object null',
  'SyntaxError',
  'number 1',
  'number 5',
  '[6]',
  'SyntaxError TypeError number 5 RangeError'
];
let wrong = 0;
for (let i = 0; i < Math.max(said.length, want.length); i++) if (said[i] !== want[i]) { wrong++; console.log(`got      ${said[i]}\nexpected ${want[i]}`); }
if (wrong) throw new Error(wrong + ' wrong');
