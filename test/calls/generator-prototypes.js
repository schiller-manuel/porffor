// generators inherit next, return and throw from the prototype of their function, which can get others
const check = (name, got, want) => {
  if (got !== want) throw new Error(name + ': ' + got + ', not ' + want);
};
const hidden = JSON.parse('{}');
const unknown = x => { hidden[process.argv[1]] = x; return hidden[process.argv[1]]; };
const log = [];
const logged = () => log.splice(0).join(' ');
const language = Object.getPrototypeOf(function* () {}).prototype;
const usual = language.next;
const twice = function (x) { const r = usual.call(this, x); return { value: r.value * 2, done: r.done }; };
const all = list => { const out = []; for (const x of list) out.push(x); return out.join(); };
const first = list => { for (const x of list) return x; };
const everyWay = make => [
  all(make()), [ ...make() ].join(), Array.from(make()).join(), Array.from(make(), x => x + 1).join(), [ ...new Set(make()) ].join(), Math.max(...make()),
  (([ a, , b ]) => a + '-' + b)(make()), (([ a, ...b ]) => a + '-' + b)(make()), all(unknown(make())), [ ...unknown(make()) ].join(), make().next().value, unknown(make()).next().value,
  all(function* () { yield* make(); }()), all(function* () { yield* unknown(make()); }()), first(make())
].join(' ');

{
  function* three() { yield 1; yield 2; yield 3; }
  check('the language\'s', everyWay(three), '1,2,3 1,2,3 1,2,3 2,3,4 1,2,3 3 1-3 1-2,3 1,2,3 1,2,3 1 1 1,2,3 1,2,3 1');
  three.prototype.next = twice;
  check('assigned', everyWay(three), '2,4,6 2,4,6 2,4,6 3,5,7 2,4,6 6 2-6 2-4,6 2,4,6 2,4,6 2 2 2,4,6 2,4,6 2');
  delete three.prototype.next;
  check('and gone', everyWay(three), '1,2,3 1,2,3 1,2,3 2,3,4 1,2,3 3 1-3 1-2,3 1,2,3 1,2,3 1 1 1,2,3 1,2,3 1');
}
{
  function* defined() { yield 1; yield 2; yield 3; }
  Object.defineProperty(defined.prototype, 'next', { value: twice });
  function* other() { yield 1; yield 2; yield 3; }
  check('defined', all(defined()) + ' ' + [ ...defined() ] + ' ' + all(other()), '2,4,6 2,4,6 1,2,3');
}
{
  function* taken() { yield 1; yield 2; yield 3; }
  const { prototype } = taken;
  check('before', all(taken()), '1,2,3');
  prototype.next = twice;
  check('taken out', all(taken()) + ' ' + [ ...taken() ], '2,4,6 2,4,6');
}
{
  function* whole() { yield 1; yield 2; yield 3; }
  whole.prototype = { __proto__: whole.prototype, next: twice };
  check('another object', all(whole()), '2,4,6');
  whole.prototype = null;
  check('none', all(whole()) + ' ' + (Object.getPrototypeOf(whole()) === language), '1,2,3 true');
}
{
  function* named() { yield 1; yield 2; yield 3; }
  const key = unknown('proto' + 'type');
  named[key].next = twice;
  check('by an unknown name', all(named()), '2,4,6');
  function* given() { yield 1; yield 2; yield 3; }
  given.prototype[unknown('next')] = twice;
  check('an unknown name there', all(given()), '2,4,6');
  function* merged() { yield 1; yield 2; yield 3; }
  Object.assign(merged.prototype, { next: twice });
  check('merged', all(merged()), '2,4,6');
  function* below() { yield 1; yield 2; yield 3; }
  Object.setPrototypeOf(below.prototype, { __proto__: language, next: twice });
  check('further up', all(below()), '2,4,6');
  function* replaced() { yield 1; yield 2; yield 3; }
  Object.defineProperty(replaced, 'prototype', { value: { __proto__: language, next: twice } });
  check('defined as a whole', all(replaced()), '2,4,6');
  function* handed() { yield 1; yield 2; yield 3; }
  const change = f => { f.prototype.next = twice; };
  unknown(change)(unknown(handed));
  check('by somebody else', all(handed()), '2,4,6');
}
{
  function* ends() { try { yield 1; yield 2; } finally { log.push('end'); } }
  first(ends());
  check('usual end', logged(), 'end');
  ends.prototype.return = function (x) { log.push('return'); return language.return.call(this, x); };
  first(ends());
  const [ a ] = ends();
  check('another return', logged() + ' ' + a, 'return end return end 1');
  for (const x of function* () { yield* ends(); }()) break;
  check('from outside', logged(), 'return end');
  all(ends());
  check('at the end', logged(), 'end');
  ends.prototype.return = undefined;
  first(ends());
  check('no return', logged(), '');
  ends.prototype.return = 5;
  let error;
  try { first(ends()); } catch (e) { error = e.constructor.name; }
  check('not a function', error + logged(), 'TypeError');
}
{
  function* since() { try { yield 1; yield 2; yield 3; } finally { log.push('end'); } }
  const out = [];
  for (const x of since()) {
    out.push(x);
    since.prototype.next = twice;
  }
  check('next is asked for at the start', out.join() + ' ' + logged() + ' ' + all(since()) + ' ' + logged(), '1,2,3 end 2,4,6 end');
  for (const x of since()) {
    since.prototype.return = function () { log.push('late'); return {}; };
    break;
  }
  check('return when it is needed', logged(), 'late');
}
{
  function* iterates() { yield 1; yield 2; yield 3; }
  iterates.prototype[Symbol.iterator] = () => [ 7, 8 ][Symbol.iterator]();
  check('another iterator', all(iterates()) + ' ' + [ ...iterates() ] + ' ' + iterates().next().value, '7,8 7,8 1');
  function* throws() { try { yield 1; } catch (e) { yield 'caught ' + e; } }
  throws.prototype.throw = function (e) { log.push('throw ' + e); return language.throw.call(this, e); };
  const outer = function* () { yield* throws(); }();
  outer.next();
  check('throw', outer.throw(5).value + ' ' + logged() + ' ' + [ ...outer ], 'caught 5 throw 5 ');
}
class Bag {
  constructor(...items) { this.items = items; }
  *[Symbol.iterator]() { yield* this.items; }
  *pairs() { for (const x of this.items) yield [ x, x * x ]; }
}
{
  const bag = new Bag(1, 2, 3);
  check('methods', all(bag) + ' ' + [ ...bag ] + ' ' + [ ...bag.pairs() ], '1,2,3 1,2,3 1,1,2,4,3,9');
  Bag.prototype[Symbol.iterator].prototype.next = twice;
  check('methods changed', all(bag) + ' ' + [ ...bag ] + ' ' + [ ...bag.pairs() ] + ' ' + all(unknown(bag)), '2,4,6 2,4,6 1,1,2,4,3,9 2,4,6');
}
{
  function* helped() { yield 1; yield 2; yield 3; }
  check('helpers', helped().map(x => x + 1).toArray().join() + ' ' + helped().reduce((a, b) => a + b), '2,3,4 6');
  helped.prototype.next = twice;
  check('helpers changed', helped().map(x => x + 1).toArray().join() + ' ' + helped().reduce((a, b) => a + b) + ' ' + helped().take(2).toArray(), '3,5,7 12 2,4');
}
(async () => {
  async function* later() { try { yield 1; yield 2; yield 3; } finally { log.push('end'); } }
  const collect = async list => { const out = []; for await (const x of list) out.push(x); return out.join(); };
  const own = Object.getPrototypeOf(Object.getPrototypeOf(later())), next = own.next;
  check('async', await collect(later()) + ' ' + logged() + ' ' + await collect(unknown(later())) + ' ' + logged(), '1,2,3 end 1,2,3 end');
  later.prototype.next = async function () { const r = await next.call(this); return { value: r.value * 2, done: r.done }; };
  check('async changed', await collect(later()) + ' ' + logged() + ' ' + await collect(unknown(later())) + ' ' + logged() + ' ' + (await later().next()).value, '2,4,6 end 2,4,6 end 2');
  check('async inside', await collect(async function* () { yield* later(); }()) + ' ' + logged(), '2,4,6 end');
  later.prototype.return = async function () { log.push('return'); return {}; };
  for await (const x of later()) break;
  check('async return', logged(), 'return');
  delete later.prototype.next;
  for await (const x of later()) break;
  check('only return', logged(), 'return');
})().catch(e => { console.log(e); process.exit(1); });
