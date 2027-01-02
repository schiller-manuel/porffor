// small arrays and objects nothing is known about: what they are made with, how they grow, and that reused memory starts empty
const run = process.argv.length < 5;
let failed = 0;
const check = (name, actual, expected) => {
  if (actual === expected) return;
  failed++;
  console.log(`${name}: got ${actual}, expected ${expected}`);
};
// called through objects with names from outside, so they stay general
const make = {};
const name = run ? 'made' : 'other';
make[name] = [ () => [], a => [ a ], (a, b) => [ a, b ], (a, b, c) => [ a, b, c ], (a, b, c, d) => [ a, b, c, d ], (a, b, c, d, e) => [ a, b, c, d, e ] ];
make[name + 'o'] = [
  () => ({}), a => ({ a }), (a, b) => ({ a, b }), (a, b, c) => ({ a, b, c }), (a, b, c, d) => ({ a, b, c, d }), (a, b, c, d, e) => ({ a, b, c, d, e }),
  (a, b, c, d, e, f) => ({ a, b, c, d, e, f }), (a, b, c, d, e, f, g) => ({ a, b, c, d, e, f, g }), (a, b, c, d, e, f, g, h) => ({ a, b, c, d, e, f, g, h }),
  (a, b, c, d, e, f, g, h, i) => ({ a, b, c, d, e, f, g, h, i })
];
const lists = make.made ?? make.other, objects = make.madeo ?? make.othero;
make.Kind = class { constructor(a, b, more) { this.a = a; this.b = b; if (more) { this.c = more; this.d = a; this.e = b; } } };
const Kind = make[run ? 'Kind' : 'none'];
const show = x => Object.is(x, -0) ? '-0' : typeof x === 'bigint' ? x + 'n' : typeof x === 'object' && x !== null ? '{' + Object.keys(x) + '}' : typeof x === 'function' ? 'f' + x() : String(x);
const some = [ -0, 'text', 2n ** 62n + 5n, null, undefined, NaN, Symbol.iterator, true, () => 7, { z: 1 }, -5n, 1e300, '', [ 3 ] ];

let seen = '';
for (let n = 0; n < lists.length; n++) {
  const list = lists[n](...some);
  seen += `${list.length}:${list.map(show)};`;
  for (let i = 0; i < 9; i++) list.push(i);
  seen += `${list.length}:${list.map(show).slice(n)};`;
}
check('elements', seen, '0:;9:0,1,2,3,4,5,6,7,8;1:-0;10:0,1,2,3,4,5,6,7,8;2:-0,text;11:0,1,2,3,4,5,6,7,8;3:-0,text,4611686018427387909n;12:0,1,2,3,4,5,6,7,8;4:-0,text,4611686018427387909n,null;13:0,1,2,3,4,5,6,7,8;5:-0,text,4611686018427387909n,null,undefined;14:0,1,2,3,4,5,6,7,8;');

seen = '';
for (let n = 0; n < objects.length; n++) {
  const o = objects[n](...some);
  seen += Object.keys(o).map(k => k + show(o[k])) + ';';
  for (let i = 0; i < 10; i++) o['k' + i] = i;
  let sum = 0;
  for (let i = 0; i < 10; i++) sum += o['k' + i];
  seen += `${Object.keys(o).length},${sum},${n > 0 ? show(o.a) : 'none'},${n > 5 ? show(o.f) : 'none'};`;
}
check('properties', seen, ';10,45,none,none;a-0;11,45,-0,none;a-0,btext;12,45,-0,none;a-0,btext,c4611686018427387909n;13,45,-0,none;a-0,btext,c4611686018427387909n,dnull;14,45,-0,none;a-0,btext,c4611686018427387909n,dnull,eundefined;15,45,-0,none;a-0,btext,c4611686018427387909n,dnull,eundefined,fNaN;16,45,-0,NaN;a-0,btext,c4611686018427387909n,dnull,eundefined,fNaN,gSymbol(Symbol.iterator);17,45,-0,NaN;a-0,btext,c4611686018427387909n,dnull,eundefined,fNaN,gSymbol(Symbol.iterator),htrue;18,45,-0,NaN;a-0,btext,c4611686018427387909n,dnull,eundefined,fNaN,gSymbol(Symbol.iterator),htrue,if7;19,45,-0,NaN;');

// what they're made with runs in order and before them
const order = [];
const step = x => { order.push(x); return order.length; };
make.order = () => [ step('a'), step('b'), { x: step('c'), y: [ step('d') ] }, step('e') ];
const made = make[run ? 'order' : 'none']();
check('order', `${order} ${made[0]}${made[1]}${made[2].x}${made[2].y[0]}${made[3]}`, 'a,b,c,d,e 12345');

// longer than they were made: holes, whatever the memory held before, and nothing of what comes behind them
const kept = new Array(500).fill(null);
let holes = 0, wrong = 0;
for (let i = 0; i < 60000; i++) {
  const l = lists[i % 5](i, 'x' + i, i, i), o = objects[i % 10](i, 'y' + i, i, i, i, i, i, i, i), n = i % 5;
  l.length = 4;
  for (let k = n; k < 4; k++) if (l[k] === undefined && !(k in l)) holes++;
  if (n < 4) l[3] = o;
  if (n > 2) l.push(o, i);
  o.last = l;
  const p = new Kind(i, l, i % 3 === 0 ? o : null), q = { ...p };
  if (i % 7 === 0) kept[i / 7 % 500] = [ i, l, o, p, q ];
}
for (const x of kept) {
  const [ i, l, o, p, q ] = x;
  if (i % 5 > 1 && l[1] !== 'x' + i || i % 5 < 4 && l[3] !== o || i % 5 > 2 && (l[4] !== o || l[5] !== i) || i % 10 > 1 && o.b !== 'y' + i || o.last !== l || Object.keys(o).length !== i % 10 + 1) wrong++;
  for (const y of [ p, q ]) if (y.a !== i || y.b !== l || i % 3 === 0 && (y.c !== o || y.d !== i || y.e !== l)) wrong++;
}
check('memory used again', `${holes} ${wrong}`, '120000 0');

process.exit(failed ? 1 : 0);
