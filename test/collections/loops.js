// loops over arrays, maps and sets and their keys(), values() and entries() go over them in place, [ key, value ] is bound
// without making the pair
function check(name, actual, expected) {
  if (!Object.is(actual, expected)) throw new Error(name + ': got ' + String(actual) + ', expected ' + String(expected));
}

const text = v => typeof v === 'string' ? '"' + v + '"' : Object.is(v, -0) ? '-0' :
  Array.isArray(v) ? '[' + v.map(text).join(' ') + ']' : typeof v === 'object' && v !== null ? '{' + Object.keys(v) + '}' : String(v);
const eq = (name, actual, expected) => check(name, text(actual), expected);

const array = [ 'a', , 0, -0, { x: 1 } ];
const map = new Map([ [ 0, 'zero' ], [ 'k', 0 ], [ -0, 'replaced' ], [ NaN, undefined ], [ null, [ 7, 8 ] ] ]);
const set = new Set([ 0, 'k', NaN, null, 0 ]);
const none = [ [], new Map(), new Set() ];


// the type is known here
{
  const out = [];
  for (const k of array.keys()) out.push(k + 1);
  for (const v of array.values()) out.push(v);
  for (const e of array.entries()) out.push(e);
  for (const [ i, v ] of array.entries()) out.push(i * 2, v);
  eq('array', out, '[1 2 3 4 5 "a" undefined 0 -0 {x} [0 "a"] [1 undefined] [2 0] [3 -0] [4 {x}] 0 "a" 2 undefined 4 0 6 -0 8 {x}]');
}
{
  const out = [];
  const known = new Map([ [ 1, 'one' ], [ 'two', 2 ] ]);
  for (const k of known.keys()) out.push(k);
  for (const v of known.values()) out.push(v);
  for (const e of known.entries()) out.push(e);
  for (const e of known) out.push(e);
  for (const [ k, v ] of known) out.push(v, k);
  for (const [ k, v ] of known.entries()) out.push(v, k);
  eq('known map', out, '[1 "two" "one" 2 [1 "one"] ["two" 2] [1 "one"] ["two" 2] "one" 1 2 "two" "one" 1 2 "two"]');
}
{
  const out = [];
  const known = new Set([ 5, 'five' ]);
  for (const k of known.keys()) out.push(k);
  for (const v of known.values()) out.push(v);
  for (const e of known.entries()) out.push(e);
  for (const v of known) out.push(v);
  for (const [ k, v ] of known.entries()) out.push(k, v);
  eq('known set', out, '[5 "five" 5 "five" [5 5] ["five" "five"] 5 "five" 5 5 "five" "five"]');
}

// and not here
const loops = {
  own: x => { const out = []; for (const e of x) out.push(e); return out; },
  keys: x => { const out = []; for (const e of x.keys()) out.push(e); return out; },
  values: x => { const out = []; for (const e of x.values()) out.push(e); return out; },
  entries: x => { const out = []; for (const e of x.entries()) out.push(e); return out; },
  'entries, both': x => { const out = []; for (const [ k, v ] of x.entries()) out.push(k, v); return out; },
  'entries, first': x => { const out = []; for (const [ k ] of x.entries()) out.push(k); return out; },
  'entries, second': x => { const out = []; for (const [ , v ] of x.entries()) out.push(v); return out; },
  'entries, neither': x => { let n = 0; for (const [] of x.entries()) n++; return n; },
  'entries, three': x => { const out = []; for (const [ k, v, more = 'more' ] of x.entries()) out.push(k, v, more); return out; },
  'entries, rest': x => { const out = []; for (const [ k, ...rest ] of x.entries()) out.push(k, rest); return out; },
  'entries, default': x => { const out = []; for (const [ k = 'K', v = 'V' ] of x.entries()) out.push(k, v); return out; },
  'entries, function': x => { const out = []; for (const [ k, v = () => 1 ] of x.entries()) out.push(typeof v === 'function' ? v.name + v() : v); return out; },
  'entries, var': x => { const out = []; for (var [ k, v ] of x.entries()) out.push(k, v); return out.concat(k, v); },
  'entries, let': x => { const out = []; for (let [ k, v ] of x.entries()) { k = [ k ]; v += ''; out.push(k, v); } return out; },
  'entries, assigned': x => { const out = [], o = {}; let k; for ([ k, o.v ] of x.entries()) out.push(k, o.v); return out.concat(k, o.v); },
  'entries, closures': x => { const out = []; for (const [ k, v ] of x.entries()) out.push(() => [ k, v ]); return out.map(f => f()); },
  'entries, written closures': x => { const out = []; for (let [ k, v ] of x.entries()) { out.push(() => [ k, v ]); k = 1; } return out.map(f => f()); }
};
const each = (name, x, expected) => {
  for (const way in loops) if (way in expected) eq(name + ', ' + way, loops[way](x), expected[way]);
};

each('array', array, {
  own: '["a" undefined 0 -0 {x}]',
  keys: '[0 1 2 3 4]',
  values: '["a" undefined 0 -0 {x}]',
  entries: '[[0 "a"] [1 undefined] [2 0] [3 -0] [4 {x}]]',
  'entries, both': '[0 "a" 1 undefined 2 0 3 -0 4 {x}]',
  'entries, first': '[0 1 2 3 4]',
  'entries, second': '["a" undefined 0 -0 {x}]',
  'entries, neither': '5',
  'entries, three': '[0 "a" "more" 1 undefined "more" 2 0 "more" 3 -0 "more" 4 {x} "more"]',
  'entries, rest': '[0 ["a"] 1 [undefined] 2 [0] 3 [-0] 4 [{x}]]',
  'entries, default': '[0 "a" 1 "V" 2 0 3 -0 4 {x}]',
  'entries, function': '["a" "v1" 0 -0 {x}]',
  'entries, var': '[0 "a" 1 undefined 2 0 3 -0 4 {x} 4 {x}]',
  'entries, let': '[[0] "a" [1] "undefined" [2] "0" [3] "0" [4] "[object Object]"]',
  'entries, assigned': '[0 "a" 1 undefined 2 0 3 -0 4 {x} 4 {x}]',
  'entries, closures': '[[0 "a"] [1 undefined] [2 0] [3 -0] [4 {x}]]',
  'entries, written closures': '[[1 "a"] [1 undefined] [1 0] [1 -0] [1 {x}]]'
});
each('map', map, {
  own: '[[0 "replaced"] ["k" 0] [NaN undefined] [null [7 8]]]',
  keys: '[0 "k" NaN null]',
  values: '["replaced" 0 undefined [7 8]]',
  entries: '[[0 "replaced"] ["k" 0] [NaN undefined] [null [7 8]]]',
  'entries, both': '[0 "replaced" "k" 0 NaN undefined null [7 8]]',
  'entries, first': '[0 "k" NaN null]',
  'entries, second': '["replaced" 0 undefined [7 8]]',
  'entries, neither': '4',
  'entries, three': '[0 "replaced" "more" "k" 0 "more" NaN undefined "more" null [7 8] "more"]',
  'entries, rest': '[0 ["replaced"] "k" [0] NaN [undefined] null [[7 8]]]',
  'entries, default': '[0 "replaced" "k" 0 NaN "V" null [7 8]]',
  'entries, function': '["replaced" 0 "v1" [7 8]]',
  'entries, var': '[0 "replaced" "k" 0 NaN undefined null [7 8] null 7 8]',
  'entries, closures': '[[0 "replaced"] ["k" 0] [NaN undefined] [null [7 8]]]',
  'entries, written closures': '[[1 "replaced"] [1 0] [1 undefined] [1 [7 8]]]'
});
each('set', set, {
  own: '[0 "k" NaN null]',
  keys: '[0 "k" NaN null]',
  values: '[0 "k" NaN null]',
  entries: '[[0 0] ["k" "k"] [NaN NaN] [null null]]',
  'entries, both': '[0 0 "k" "k" NaN NaN null null]',
  'entries, second': '[0 "k" NaN null]',
  'entries, let': '[[0] "0" ["k"] "k" [NaN] "NaN" [null] "null"]'
});
for (const x of none) for (const way in loops) eq('nothing, ' + way, [ loops[way](x) ].flat(), way === 'entries, neither' ? '[0]' : way === 'entries, var' || way === 'entries, assigned' ? '[undefined undefined]' : '[]');

// typed arrays, objects with such methods of their own and null keep calling them
each('typed array', new Int8Array([ 5, -6 ]), { own: '[5 -6]', keys: '[0 1]', values: '[5 -6]', entries: '[[0 5] [1 -6]]', 'entries, both': '[0 5 1 -6]' });
each('own methods', {
  keys: () => [ 'own' ], values: () => new Set([ 1, 2 ]), entries: () => new Map([ [ 1, 2 ], [ 3, 4 ] ]), [Symbol.iterator]: () => [ 9 ].values()
}, { own: '[9]', keys: '["own"]', values: '[1 2]', entries: '[[1 2] [3 4]]', 'entries, both': '[1 2 3 4]', 'entries, rest': '[1 [2] 3 [4]]' });
each('arrays of pairs', { entries: () => [ [ 1, 2, 3 ], 'xy', new Set([ 5, 6 ]), [] ] }, { 'entries, both': '[1 2 "x" "y" 5 6 undefined undefined]' });
for (const way of [ 'own', 'keys', 'values', 'entries', 'entries, both' ]) for (const x of [ null, undefined, 5, {} ]) {
  let error = 'nothing';
  try { loops[way](x); } catch (e) { error = e.name; }
  check(way + ' of ' + text(x), error, 'TypeError');
}

// pairs of a map, a list of pairs and other iterables through one loop
const pairs = x => { const out = []; for (const [ a, b ] of x) out.push(a, b); return out; };
const nested = x => { const out = []; for (const [ { n }, [ a, b = n ] ] of x) out.push(n, a, b); return out; };
for (let i = 0; i < 2; i++) {
  eq('pairs of a map', pairs(map), '[0 "replaced" "k" 0 NaN undefined null [7 8]]');
  eq('pairs of a list', pairs([ [ 1, 2 ], [ 3 ], 'ab' ]), '[1 2 3 undefined "a" "b"]');
  eq('pairs of a set', pairs(new Set([ [ 1, 2 ], 'cd' ])), '[1 2 "c" "d"]');
  eq('pairs of a generator', pairs(function* () { yield [ 1, 2 ]; yield new Map([ [ 1, 2 ], [ 3, 4 ] ]); }()), '[1 2 [1 2] [3 4]]');
  eq('nested, map', nested(new Map([ [ { n: 1 }, [ 2, 3 ] ], [ { n: 4 }, [ 5 ] ] ])), '[1 2 3 4 5 4]');
  eq('nested, list', nested([ [ { n: 1 }, [ 2, 3 ] ], [ { n: 4 }, [ 5 ] ] ]), '[1 2 3 4 5 4]');
}
let failed = '';
try { pairs([ [ 1, 2 ], 5 ]); } catch (e) { failed = e.name; }
check('a number is no pair', failed, 'TypeError');

// labels, continue, break, return and throw
const jumps = x => {
  const out = [];
  outer: for (const [ k, v ] of x) {
    for (const w of x.values()) {
      if (w === 2) continue outer;
      if (k === 'c') break outer;
      out.push(k + v + w);
    }
  }
  for (const k of x.keys()) if (k === 'b') return out.concat(k);
};
eq('jumps', jumps(new Map([ [ 'a', 1 ], [ 'b', 2 ], [ 'c', 3 ] ])), '["a11" "b21" "b"]');
const thrower = x => { for (const [ k, v ] of x.entries()) if (v > 1) throw k; };
let thrown = 0;
try { thrower(new Map([ [ 'a', 1 ], [ 'b', 2 ] ])); } catch (e) { thrown = e; }
check('throw', thrown, 'b');
try { thrower([ 0, 1, 5 ]); } catch (e) { thrown = e; }
check('throw of an array', thrown, 2);

// lists that change under the loop
{
  const list = [ 1, 2, 3 ], seen = [];
  for (const [ i, x ] of list.entries()) {
    seen.push(i, x);
    if (i === 0) list.pop();
    if (i === 1) list.push(8, 9);
    if (i === 2) list.length = 4;
  }
  eq('array', seen, '[0 1 1 2 2 8 3 9]');
}
{
  const m = new Map([ [ 1, 1 ], [ 2, 2 ], [ 3, 3 ] ]), seen = [];
  for (const [ k, v ] of m) {
    seen.push(k);
    if (k === 1) m.delete(1), m.delete(2), m.set(1, 'again');
    if (k === 3) m.clear(), m.set(4, 4);
  }
  eq('map', seen, '[1 3 4]');
}

// evaluated once, before the loop starts
{
  let calls = 0;
  const get = () => { calls++; return map; };
  for (const k of get().keys()) ;
  for (const [ k, v ] of get().entries()) ;
  check('receiver', calls, 2);
  let m = new Map([ [ 1, 2 ], [ 3, 4 ] ]);
  const seen = [];
  for (const k of m.keys()) { seen.push(k); m = null; }
  eq('receiver variable written', seen, '[1 3]');
}

// in generators, async functions and at the top level of closures
function* pairsOf(x) { for (const [ k, v ] of x) { const got = yield k; if (got) yield v; } }
{
  const it = pairsOf(new Map([ [ 1, 'one' ], [ 2, 'two' ] ]));
  eq('generator', [ it.next().value, it.next(true).value, it.next().value, it.next(true).value, it.next().done ], '[1 "one" 2 "two" true]');
}
const later = async x => { const out = []; for (const [ k, v ] of x.entries()) out.push(await k, await v); return out; };
const awaited = async x => { const out = []; for await (const [ k, v ] of x.entries()) out.push(k, v); for await (const k of x) out.push(k); return out; };
(async () => {
  eq('async map', await later(new Map([ [ 1, 2 ], [ 3, 4 ] ])), '[1 2 3 4]');
  eq('async array', await later([ 'x', 'y' ]), '[0 "x" 1 "y"]');
  eq('for await', await awaited(new Map([ [ 1, 2 ], [ 3, 4 ] ])), '[1 2 3 4 [1 2] [3 4]]');
  eq('for await, set', await awaited(new Set([ 1, 2 ])), '[1 1 2 2 1 2]');
  console.log('ok');
})();
