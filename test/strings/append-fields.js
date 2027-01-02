// adding to a field or an element of an object anything is known of: what is there may be no text, but an object with a layout
const said = [], say = (...x) => said.push(x.map(String).join(' '));
const later = x => process.argv.length > 99 ? null : x;
class Box { constructor(n) { this.b = [ n, 0 ]; this.c = { n }; this.t = 't'; } }
class Text { constructor(s) { this.s = s; this.asked = 0; } toString() { this.asked++; return 'T' + this.s; } }
class Num { constructor(n) { this.n = n; } valueOf() { return this.n; } toString() { return 'never'; } }
const open = o => (Object.isFrozen(o), o);

const fields = n => {
  const p = open(new Box(n));
  p.b += 1; p.c += '!'; p.t += [ n, n ];
  say('fields', p.b, p.c, p.t);
  p.b += 1; p.c += 2; p.t += null;
  say('again', p.b, p.c, p.t);
};
const own = n => {
  const p = open(new Box(n)), t = new Text(n);
  p.b = t; p.c = new Num(n); p.t = n;
  p.b += '-'; p.c += 1; p.t += 1;
  say('own', p.b, p.c, p.t, t.asked, typeof p.c);
};
const elements = (n, k) => {
  const p = open(new Box(n));
  p[k] += 1; p.t = new Text(n); p['t'.concat(later(''))] += 'x';
  say('elements', k, p[k], p.t);
};
// in a loop, where what is known of a field is kept
const loop = n => {
  const p = open(new Box(n)), t = new Text(n);
  let s = '';
  for (let i = 0; i < 6; i++) {
    if (i === 3) p.t = t;
    p.t += i;
    s += t.asked + ' ';
    if (i === 4) p.t = [ i, n ];
  }
  say('loop', p.t, s, t.asked);
};
const failing = n => {
  const p = open(new Box(n));
  p.b = { toString() { throw new RangeError('no text ' + n); } };
  try { p.b += 1; say('no error'); } catch (e) { say(e.name, e.message, typeof p.b); }
  p.b = Object.setPrototypeOf({ n }, null);
  try { p.b += 1; say('no error'); } catch (e) { say(e.name, typeof p.b); }
};
// first what is there, then what is added
const order = n => {
  const p = open(new Box(n)), l = [];
  p.b = { toString() { l.push('there'); return 'a'; } };
  p.b += { toString() { l.push('added'); return 'b'; } };
  say('order', p.b, l);
};
const long = n => {
  const p = open(new Box(n)), part = 'x'.repeat(600);
  p.b += part; p.b += part; p.b += part; p.b += [ 1, 2 ];
  say('long', p.b.length, p.b.slice(0, 4), p.b.slice(-5));
};
for (const n of [ 1, 2, 3 ]) { fields(n); own(n); elements(n, n % 2 ? 'b' : 'c'); loop(n); failing(n); order(n); long(n); }

const want = [
  'fields 1,01 [object Object]! t1,1',
  'again 1,011 [object Object]!2 t1,1null',
  'own T1- 2 2 1 number',
  'elements b 1,01 T1x',
  'loop 4,15 0 0 0 1 1 1  1',
  'RangeError no text 1 object',
  'TypeError object',
  'order ab there,added',
  'long 1806 1,0x xx1,2',
  'fields 2,01 [object Object]! t2,2',
  'again 2,011 [object Object]!2 t2,2null',
  'own T2- 3 3 1 number',
  'elements c [object Object]1 T2x',
  'loop 4,25 0 0 0 1 1 1  1',
  'RangeError no text 2 object',
  'TypeError object',
  'order ab there,added',
  'long 1806 2,0x xx1,2',
  'fields 3,01 [object Object]! t3,3',
  'again 3,011 [object Object]!2 t3,3null',
  'own T3- 4 4 1 number',
  'elements b 3,01 T3x',
  'loop 4,35 0 0 0 1 1 1  1',
  'RangeError no text 3 object',
  'TypeError object',
  'order ab there,added',
  'long 1806 3,0x xx1,2'
];
let wrong = 0;
for (let i = 0; i < Math.max(said.length, want.length); i++) if (said[i] !== want[i]) { wrong++; console.log(`got      ${said[i]}\nexpected ${want[i]}`); }
if (wrong) throw new Error(wrong + ' wrong');
