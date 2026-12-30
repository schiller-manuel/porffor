const said = [], say = (...a) => { said.push(a.map(x => x === null ? 'null' : typeof x === "bigint" ? x + "n" : typeof x === "object" ? JSON.stringify(x, (k, v) => typeof v === "bigint" ? v + "n" : v) : String(x)).join(' ')); };
const out = [];
const put = (...x) => out.push(x.map(v => typeof v === 'function' ? 'fn ' + v.name : typeof v === 'symbol' ? v.toString() : v === undefined ? 'undefined' : JSON.stringify(v)).join(' '));
const S = Symbol('s');
class E extends Error { constructor(m) { super(m); this.code = 7; } }
const all = [ 'text', 5, true, S, 1n, [ 1, 2 ], { a: 1, get b() { return 2; } }, function named(x, y) {}, /x/g, new E('m'), new TypeError('t', { cause: 'c' }), Object.create({ up: 1 }), new Date(0) ];
const show = d => d === undefined ? 'none' : 'value' in d ? [ typeof d.value, typeof d.value === 'object' ? '' : String(d.value), d.writable, d.enumerable, d.configurable ].join('/') : [ typeof d.get, typeof d.set, d.enumerable, d.configurable ].join('/');
for (const k of [ 'length', 'a', 'b', 'name', 'message', 'code', 'cause', 'lastIndex', 'up', '0', '1', 'nothing' ]) put(k, all.map(x => show(Object.getOwnPropertyDescriptor(x, k))).join(' '));
for (const x of [ null, undefined ]) { let t = 'none'; try { Object.getOwnPropertyDescriptor(x, 'a'); } catch (e) { t = e.constructor.name; } put(t); }
for (const x of all) if (!(x instanceof Error)) put(Object.keys(Object.getOwnPropertyDescriptors(x)).join());

// defining on whatever is given
const define = (o, k, v) => { try { return Object.defineProperty(o, k, { value: v, writable: true, configurable: true }) === o; } catch (e) { return e.constructor.name; } };
put(all.map(x => define(x, 'extra', () => 'called')));
put(all.map(x => typeof x === 'object' || typeof x === 'function' ? x.extra() : x.extra));
put([ null, undefined ].map(x => define(x, 'extra', 1)));
const access = (o, k) => { try { let kept = 0; Object.defineProperty(o, k, { get() { return kept + 1; }, set(v) { kept = v * 2; }, enumerable: true, configurable: true }); return true; } catch (e) { return e.constructor.name; } };
put(all.map(x => access(x, 'live')));
for (const x of all) if (typeof x === 'object' || typeof x === 'function') { const before = x.live; x.live = 21; put(before, x.live, Object.keys(x).includes('live')); }
const pick = process.argv.length > 1 ? 'given' : 'other';
put(all.map(x => define(x, pick, [ 1, 2, 3 ])));
for (const x of all) if (typeof x === 'object' || typeof x === 'function') put(x.given.length, x.given[1], x.other);
say(out.join('\n'));
// one of the functions of the language
{
  const out = [], names = [ 'toString', 'valueOf', 'hasOwnProperty', 'own' ], o = { own: 5 };
  const show = d => d === undefined ? 'none' : JSON.stringify([ typeof d.value === 'function' ? 'fn' : d.value, typeof d.get, d.writable, d.enumerable, d.configurable ]);
  for (const k of names) out.push([ 'name', 'length', 'mine', 'live', 'other' ].map(n => show(Object.getOwnPropertyDescriptor(o[k], n))).join(' '));
  Object.defineProperty(Object.prototype.valueOf, 'live', { get() { return 9; }, configurable: true });
  for (const k of names.slice(0, 3)) { o[k].mine = k; out.push([ 'name', 'length', 'mine', 'live', 'other' ].map(n => show(Object.getOwnPropertyDescriptor(o[k], n))).join(' ')); }
  for (const k of names.slice(0, 3)) delete o[k].mine;
  delete Object.prototype.valueOf.live;
  for (const k of names) out.push([ 'mine', 'live' ].map(n => show(Object.getOwnPropertyDescriptor(o[k], n))).join(' '));
  say(out.join('\n'));
}
// also its constructors
{
  const show = d => d === undefined ? 'none' : JSON.stringify([ typeof d.value === 'function' ? 'fn ' + d.value.name : d.value, typeof d.get, d.writable, d.enumerable, d.configurable ]);
  const given = { type: 'none' }, asked = Object.keys({ constructor: 1, toString: 1, type: 1 }), out = [];
  for (const k of asked) for (const n of [ 'keys', 'from', 'prototype', 'name', 'length', 'missing' ]) out.push(show(Object.getOwnPropertyDescriptor(given[k], n)));
  for (const k of asked) for (const n of [ 'keys', 'from', 'missing' ]) out.push(show(Object.getOwnPropertyDescriptor([][k] ?? given[k], n)));
  say(out.join('\n'));
}

const want = [
  "\"length\" \"number/4/false/false/false none none none none number/2/true/false/false none number/2/false/false/true none none none none none\"\n\"a\" \"none none none none none none number/1/true/true/true none none none none none none\"\n\"b\" \"none none none none none none function/undefined/true/true none none none none none none\"\n\"name\" \"none none none none none none none string/named/false/false/true none none none none none\"\n\"message\" \"none none none none none none none none none string/m/true/false/true string/t/true/false/true none none\"\n\"code\" \"none none none none none none none none none number/7/true/true/true none none none\"\n\"cause\" \"none none none none none none none none none none string/c/true/false/true none none\"\n\"lastIndex\" \"none none none none none none none none number/0/true/false/false none none none none\"\n\"up\" \"none none none none none none none none none none none none none\"\n\"0\" \"string/t/false/true/false none none none none number/1/true/true/true none none none none none none none\"\n\"1\" \"string/e/false/true/false none none none none number/2/true/true/true none none none none none none none\"\n\"nothing\" \"none none none none none none none none none none none none none\"\n\"TypeError\"\n\"TypeError\"\n\"0,1,2,3,length\"\n\"\"\n\"\"\n\"\"\n\"\"\n\"0,1,length\"\n\"a,b\"\n\"length,name,prototype\"\n\"lastIndex\"\n\"\"\n\"\"\n[\"TypeError\",\"TypeError\",\"TypeError\",\"TypeError\",\"TypeError\",true,true,true,true,true,true,true,true]\n[null,null,null,null,null,\"called\",\"called\",\"called\",\"called\",\"called\",\"called\",\"called\",\"called\"]\n[\"TypeError\",\"TypeError\"]\n[\"TypeError\",\"TypeError\",\"TypeError\",\"TypeError\",\"TypeError\",true,true,true,true,true,true,true,true]\n1 43 true\n1 43 true\n1 43 true\n1 43 true\n1 43 true\n1 43 true\n1 43 true\n1 43 true\n[\"TypeError\",\"TypeError\",\"TypeError\",\"TypeError\",\"TypeError\",true,true,true,true,true,true,true,true]\n3 2 undefined\n3 2 undefined\n3 2 undefined\n3 2 undefined\n3 2 undefined\n3 2 undefined\n3 2 undefined\n3 2 undefined",
  "[\"toString\",\"undefined\",false,false,true] [0,\"undefined\",false,false,true] none none none\n[\"valueOf\",\"undefined\",false,false,true] [0,\"undefined\",false,false,true] none none none\n[\"hasOwnProperty\",\"undefined\",false,false,true] [1,\"undefined\",false,false,true] none none none\nnone none none none none\n[\"toString\",\"undefined\",false,false,true] [0,\"undefined\",false,false,true] [\"toString\",\"undefined\",true,true,true] none none\n[\"valueOf\",\"undefined\",false,false,true] [0,\"undefined\",false,false,true] [\"valueOf\",\"undefined\",true,true,true] [null,\"function\",null,false,true] none\n[\"hasOwnProperty\",\"undefined\",false,false,true] [1,\"undefined\",false,false,true] [\"hasOwnProperty\",\"undefined\",true,true,true] none none\nnone none\nnone none\nnone none\nnone none",
  "[\"fn keys\",\"undefined\",true,false,true]\nnone\n[{},\"undefined\",false,false,false]\n[\"Object\",\"undefined\",false,false,true]\n[1,\"undefined\",false,false,true]\nnone\nnone\nnone\nnone\n[\"toString\",\"undefined\",false,false,true]\n[0,\"undefined\",false,false,true]\nnone\nnone\nnone\nnone\nnone\n[4,\"undefined\",false,false,false]\nnone\nnone\n[\"fn from\",\"undefined\",true,false,true]\nnone\nnone\nnone\nnone\nnone\nnone\nnone"
];
want.forEach((x, i) => { if (said[i] !== x) throw new Error(`line ${i + 1}: ${said[i]} instead of ${x}`); });
