// functions of the language found under names only known at run time
const said = [], say = (...a) => { said.push(a.map(x => x === null ? 'null' : typeof x === "bigint" ? x + "n" : typeof x === "object" ? JSON.stringify(x, (k, v) => typeof v === "bigint" ? v + "n" : v) : String(x)).join(' ')); };
const late = process.argv.length === 2, pick = (a, b) => late ? a : b;
const out = [], put = (...x) => out.push(x.map(y => typeof y === 'function' ? 'fn ' + y.name : typeof y === 'object' ? JSON.stringify(y) : String(y)).join(' '));
const types = { type: 'plain', size: 3 };
for (const k of [ 'type', 'toString', 'constructor', 'hasOwnProperty', '__lookupGetter__', 'none' ]) {
  const v = types[k];
  put(k, typeof v, v?.length ?? 'no length', v?.type ?? 'no type', v?.name ?? 'no name', v?.keys ?? 'no keys', v?.assign?.name);
}
// a function's own keys aren't names of other functions
const known = { a: { check: x => x + 1 }, b: { check: x => x * 2 } };
for (const k of [ 'a', 'valueOf', 'b', 'toLocaleString', 'constructor' ]) put(k, known[k]?.check?.(5) ?? 'nothing', known[k]?.[pick('check', 'x')]?.(6) ?? 'nothing');
// getters found by name
const o = { get live() { return 'live ' + this.n; }, set live(v) { this.n = v; }, n: 1, plain: 2 };
for (const m of [ '__lookupGetter__', '__lookupSetter__' ]) for (const k of [ 'live', 'plain', pick('live', 'x') ]) {
  const f = o[m](k);
  put(m, k, typeof f);
  if (m === '__lookupGetter__' && f) put(f.call({ n: 'other' }));
  if (m === '__lookupSetter__' && f) { const t = {}; f.call(t, 'set'); put(t); }
}
const getter = o[pick('__lookupGetter__', 'x')]('live');
put(getter.call(o), typeof getter.prototype, getter.length);
// a table of handlers with names from outside
const handlers = { text: v => 'text ' + v, list: v => 'list ' + v.length };
const render = x => { const h = handlers[x.type]; return typeof h === 'function' && Object.hasOwn(handlers, x.type) ? h(x.value) : 'unknown ' + x.type; };
put(render({ type: 'text', value: 1 }), render({ type: 'list', value: [ 1, 2 ] }), render({ type: 'toString', value: 1 }), render({ type: 'valueOf' }));
// methods of texts, lists and numbers found by name
const call = (x, m, ...a) => { try { const r = x[m](...a); return Array.isArray(r) ? r.join('|') : r; } catch (e) { return e.constructor.name; } };
put(call('abc', pick('at', 'x'), -1), call([ 1, 2 ], pick('map', 'x'), x => x + 1), call(1.255, pick('toFixed', 'x'), 2), call({}, pick('at', 'x'), 0), call('a,b', pick('split', 'x'), ','), call([ 3, 1 ], pick('constructor', 'x'), 3));
put([ 'keys', 'entries', 'at' ].map(m => typeof [][m]), [ 'keys', 'entries', 'at' ].map(m => typeof ''[m]), [ 'keys', 'entries', 'at' ].map(m => typeof ({})[m]));
say(out.join('\n'));

const want = [
  "type string 5 no type no name no keys undefined\ntoString function 0 no type toString no keys undefined\nconstructor function 1 no type Object fn keys assign\nhasOwnProperty function 1 no type hasOwnProperty no keys undefined\n__lookupGetter__ function 1 no type __lookupGetter__ no keys undefined\nnone undefined no length no type no name no keys undefined\na 6 7\nvalueOf nothing nothing\nb 10 12\ntoLocaleString nothing nothing\nconstructor nothing nothing\n__lookupGetter__ live function\nlive other\n__lookupGetter__ plain undefined\n__lookupGetter__ live function\nlive other\n__lookupSetter__ live function\n{\"n\":\"set\"}\n__lookupSetter__ plain undefined\n__lookupSetter__ live function\n{\"n\":\"set\"}\nlive 1 undefined 0\ntext 1 list 2 unknown toString unknown valueOf\nc 2|3 1.25 TypeError a|b ||\n[\"function\",\"function\",\"function\"] [\"undefined\",\"undefined\",\"function\"] [\"undefined\",\"undefined\",\"undefined\"]"
];
want.forEach((x, i) => { if (said[i] !== x) throw new Error(`line ${i + 1}: ${said[i]} instead of ${x}`); });
