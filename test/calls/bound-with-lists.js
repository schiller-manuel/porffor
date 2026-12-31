// bound functions called with any number of arguments, or given properties
const check = (got, want, what) => {
  if (JSON.stringify(got) !== JSON.stringify(want)) throw new Error(`${what}: got ${JSON.stringify(got)}, want ${JSON.stringify(want)}`);
};
class Counter {
  constructor(name) { this.name = name; this.sum = 0; this.calls = []; }
  add(first, ...rest) { this.sum += first ?? 0; for (const x of rest) this.sum += x; this.calls.push(rest.length); return this; }
}
const counter = new Counter('one'), run = (f, ...args) => f(...args), lists = [ [], [ 1 ], process.argv.length > 90 ? [] : [ 1, 2, 3 ] ];
const add = counter.add.bind(counter), addTen = counter.add.bind(counter, 10), twice = addTen.bind(null, 5);
for (const l of lists) { run(add, ...l); run(addTen, ...l); run(twice, ...l); }
check(counter, { name: 'one', sum: 96, calls: [ 0, 0, 1, 0, 1, 2, 2, 3, 4 ] }, 'with arguments of its own');

function describe(label, value) { return `${this.name}:${label}:${value}:${arguments.length}`; }
const d = describe.bind(counter, 'x');
check(lists.map(l => run(d, ...l)), [ 'one:x:undefined:1', 'one:x:1:2', 'one:x:1:4' ], 'counting its arguments');

const max = Math.max.bind(null, 2), push = Array.prototype.push.bind(lists[1]), slice = lists[2].slice.bind(lists[2]);
check(lists.map(l => [ run(max, ...l), run(push, ...l), run(slice, ...l).join() ]), [ [ 2, 1, '1,2,3' ], [ 2, 2, '' ], [ 3, 5, '2' ] ], 'functions of the language');

// bound to a proxy, called by a function that takes what it is given
const state = { seen: [] }, proxy = new Proxy(state, { get: (t, k) => k === 'extra' ? 42 : t[k] });
function hook(a, b) { this.seen.push(`${a}${b}${this.extra}`); return this.seen.length; }
const hooks = [], register = f => hooks.push((...args) => f(...args));
register(hook.bind(proxy)); register(hook.bind(proxy, 'p'));
for (const h of hooks) for (const l of [ [], [ 1 ], [ 1, 2, 3 ] ]) h(...l);
check(state.seen, [ 'undefinedundefined42', '1undefined42', '1242', 'pundefined42', 'p142', 'p142' ], 'bound to a proxy');

// what is given to one is changed by it
const fill = function (o, k) { o[k] = this.name; return o; }.bind(counter), given = [ { a: 1 }, 'b' ];
check([ fill(...given), given[0].b, run(fill, ...given) === given[0] ], [ { a: 1, b: 'one' }, 'one', true ], 'an argument that changes');
let later;
new Promise((resolve, reject) => { run(resolve, ...[ { done: 1 } ]); later = reject; }).then(v => { v.done++; run(later, ...[ 5 ]); check(v, { done: 2 }, 'a resolver'); console.log('fine'); });

// properties of its own
const wrap = f => f.wrapped || (f.wrapped = (...args) => 'w' + f(...args));
const w1 = hook.bind(proxy, 'q'), w2 = counter.add.bind(counter), names = 'wrapped,label';
check([ wrap(w1)('r'), wrap(w1) === wrap(w1), wrap(w2)(3) === 'w' + counter, w1.wrapped === w2.wrapped ], [ 'w7', true, true, false ], 'a function kept with it');
w2.label = 'second'; w1.label ??= 'first';
check([ Object.keys(w1).join(), Object.keys(w2).join(), Object.keys(hook.bind(null)).length, 'wrapped' in w2, 'wrapped' in hook.bind(null) ], [ names, names, 0, true, false ], 'their names');
check([ w1.name, w1.length, w2.name, Object.assign({}, w2), w2.call === Function.prototype.call ], [ 'bound hook', 1, 'bound add', { label: 'second' }, true ], 'beside those of all functions');
const all = {};
for (const f of [ w1, w2 ]) for (const k in f) all[k] = (all[k] ?? '') + typeof f[k] + (k === 'label' ? f[k] : '');
check(all, { wrapped: 'functionfunction', label: 'stringfirststringsecond' }, 'in a loop over names');
check([ delete w2.label, w2.label, w2.hasOwnProperty('wrapped'), w2.hasOwnProperty('label') ], [ true, undefined, true, false ], 'taken away');
w1.name = 'other'; // can't be written
check(w1.name, 'bound hook', 'a name that stays');
