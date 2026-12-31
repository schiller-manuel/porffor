
// flat and flatMap ask whether a value is a list, which a proxy of one is too, and so is Array.prototype
const check = (name, got, want) => { if (got !== want) throw new Error(`${name}: ${got} instead of ${want}`); };
const unknown = x => process.argv.length > 90 ? null : x;
const show = x => Array.isArray(x) ? `[${Array.from({ length: x.length }, (_, i) => i in x ? show(x[i]) : '').join()}]` : typeof x === 'object' && x ? 'object' : String(x);
const over = x => new Proxy(x, {}), twice = x => over(over(x));

for (const same of [ x => x, unknown ]) {
  check('a proxy', show(same([ 1, over([ 2, 3 ]) ]).flat()), '[1,2,3]');
  check('of a proxy', show(same([ twice([ 2, [ 3 ] ]) ]).flat()), '[2,[3]]');
  check('deeper', show(same([ twice([ 2, over([ 3, [ 4 ] ]) ]) ]).flat(2)), '[2,3,[4]]');
  check('all of them', show(same([ twice([ 2, over([ 3, [ 4 ] ]) ]) ]).flat(Infinity)), '[2,3,4]');
  check('none', show(same([ over([ 2 ]) ]).flat(0)), '[[2]]');
  check('gaps', show(same([ over([ 1, , 3 ]), , over([ , ]) ]).flat()), '[1,3]');
  check('of an object', show(same([ over({ length: 1, 0: 5 }), 6 ]).flat()), '[object,6]');
  check('from a function', show(same([ 1, 2 ]).flatMap(x => over([ x, [ x ] ]))), '[1,[1],2,[2]]');
  check('a prototype', show(same([ 1, Array.prototype, over(Array.prototype) ]).flat()), '[1]');
  check('on a proxy', show(Array.prototype.flat.call(same(over([ over([ 1 ]), 2 ])))), '[1,2]');
}

const asked = [];
const list = new Proxy([ 7, , 8 ], {
  get(t, k) { asked.push(`get ${String(k)}`); return t[k]; },
  has(t, k) { asked.push(`has ${String(k)}`); return k in t; }
});
check('through traps', show(unknown([ list, 9 ]).flat()), '[7,8,9]');
check('what is asked', asked.join(), 'get length,has 0,get 0,has 1,has 2,get 2');

const { proxy, revoke } = Proxy.revocable([], {});
revoke();
let name;
try { [ 1, proxy ].flat(); } catch (e) { name = e.name; }
check('a revoked one', name, 'TypeError');
console.log('fine');
