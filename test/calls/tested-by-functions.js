const said = [], say = (...a) => { said.push(a.map(x => x === null ? 'null' : typeof x === "bigint" ? x + "n" : typeof x === "object" ? JSON.stringify(x, (k, v) => typeof v === "bigint" ? v + "n" : v) : String(x)).join(' ')); };
const isObject = x => typeof x === 'object' && x !== null;
const isText = x => typeof x === 'string';
function isObj2(value) { var type = typeof value; return value != null && (type == 'object' || type == 'function'); }
const isNum = function (x) { return typeof x === 'number'; };
const alias = isObject;
const isArr = Array.isArray;
const neither = x => !(isText(x) || isNum(x));
function isPlain(o) {
  if (isObject(o) === false) return false;
  const ctor = o.constructor;
  if (ctor === undefined) return true;
  if (typeof ctor !== 'function') return true;
  const prot = ctor.prototype;
  if (alias(prot) === false) return false;
  if (Object.prototype.hasOwnProperty.call(prot, 'isPrototypeOf') === false) return false;
  return true;
}
function odd(x) { if (x === null) return true; if (isText(x)) { return x.length > 2; } for (const k of [ 1, 2 ]) if (x === k) return k > 1; }
const maybe = x => isText(x) ? x !== '' : x === 5 || x === undefined;
const nullish = x => x == null, yes = () => true, truthy = x => x, no = x => !x;
function reset(x) { return typeof x === 'string'; }
reset = x => typeof x !== 'string';
function twice(x) { return typeof x === 'number'; }
function twice(x) { return typeof x !== 'number'; }
const many = x => x === 1 || x === 2 || x === 3 || x === 'a' || x === 'b' || x === 'c' || x === 'abc' || x === 4 || x === 5 || x === 6 || x === 7 || x === 8 || x === 9 || x === null || x === 'text' || x === false || x === 11 || x === 12 || x === 13 || x === 14 || x === 15 || x === 16 || x === 17;
const late = x => { if (kind === 'string') return true; var kind = typeof x; return kind === 'number'; };
const cased = x => { switch (typeof x) { case 'string': return true; case 'number': return x > 1; default: return false; } };
const threw = x => { if (x === undefined) throw new Error('none'); return typeof x === 'boolean'; };
const eq = x => isText(x) === true, ne = x => truthy(x) === true, nn = x => !!isText(x) !== false, inv = x => !isText(x) === !isNum(x);
const swapped = (a, b) => typeof b === 'string' && a === 1;
let turned = x => typeof x === 'string';
const util = { isText, isArr, isNumber(x) { return typeof x === 'number'; } };
class Point { constructor(x) { this.x = x; } }

const values = [ 'text', '', 'abc', 0, 1, 2, 5, NaN, -1.5, true, false, null, undefined, { a: 1 }, [ 1, 2 ], [], new Point(3), function named() {}, Symbol('s'), 10n, 0n, /x/, new Map([ [ 1, 2 ] ]), Object.create(null) ];
const show = x => typeof x === 'symbol' ? 'sym' : typeof x === 'function' ? 'fn' : typeof x === 'object' && x !== null ? 'o' + (Array.isArray(x) ? x.length : x.a ?? x.x ?? '') : String(x);
const out = [];
for (const v of values) {
  const line = [ show(v) ];
  if (isObject(v)) line.push('object', 'a' in v, v.length, typeof v.x); else line.push(typeof v, String(typeof v === 'symbol' || typeof v === 'function' ? 0 : v).length);
  if (isText(v)) line.push(v.length, v.toUpperCase(), v + 1); else line.push(typeof v);
  if (!isText(v)) line.push(v === undefined ? 'u' : v === null ? 'n' : typeof v.length); else line.push(v.charCodeAt(0));
  if (isObj2(v)) line.push(typeof v.name); else line.push('prim');
  if (isNum(v)) line.push(v + 1, v * 2); else line.push(show(v));
  if (alias(v) && !isArr(v)) line.push(v.a, v.x); else line.push(isArr(v) ? v.length + v.join('+') : show(v));
  if (Array.isArray(v)) line.push(v.length, v[0]); else line.push(v?.length);
  if (neither(v)) line.push(show(v)); else line.push(v + '!');
  if (isPlain(v)) line.push('plain', v.a); else line.push(show(v));
  if (odd(v)) line.push(v === null ? 'null' : v.length, v); else line.push(show(v), typeof v);
  if (maybe(v)) line.push(v === undefined ? 'undef' : v); else line.push(show(v));
  if (nullish(v)) line.push(v); else line.push(typeof v.x);
  if (yes(v)) line.push(show(v)); else line.push('never');
  if (truthy(v)) line.push(show(v)); else line.push(typeof v, v === '' ? 'empty' : String(v));
  if (no(v)) line.push(String(v)); else line.push(show(v));
  if (swapped(1, v)) line.push(v.length); else line.push(show(v));
  if (swapped(v, 'q')) line.push(v + 1); else line.push(show(v));
  if (turned(v)) line.push(show(v)); else line.push('turned', show(v));
  if (util.isText(v)) line.push(v.length); else if (util.isArr(v)) line.push(v.length); else if (util.isNumber(v)) line.push(v - 1); else line.push(show(v));
  if (reset(v)) line.push(show(v), typeof v); else line.push(v.length);
  if (twice(v)) line.push(show(v), typeof v); else line.push(v + 1);
  if (many(v)) line.push(v + '~', typeof v); else line.push(show(v), typeof v);
  if (late(v)) line.push(v + 1, typeof v); else line.push(show(v), typeof v);
  if (cased(v)) line.push(v + 1, v.length); else line.push(show(v), typeof v);
  try { if (threw(v)) line.push(v ? 'yes' : 'no'); else line.push(show(v), typeof v); } catch (e) { line.push(e.message, String(v)); }
  if (eq(v)) line.push(v.length); else line.push(show(v), typeof v);
  if (ne(v)) line.push(String(v)); else line.push(show(v), typeof v);
  if (nn(v)) line.push(v.length); else line.push(show(v), typeof v);
  if (inv(v)) line.push(show(v)); else line.push(v + 1, typeof v);
  if (values.indexOf(v) === 6) turned = x => typeof x !== 'string';
  if (values.indexOf(v) === 12) util.isText = x => typeof x === 'number';
  out.push(line.map(x => typeof x === 'object' || typeof x === 'function' || typeof x === 'symbol' ? show(x) : String(x)).join(' '));
}
say(out.join('\n'));
function captured(list) {
  let n = 0;
  list.forEach(v => {
    const later = () => v;
    if (!isObject(v)) { n += typeof later() === 'string' ? later().length : 1; return; }
    for (const k in v) n += k.length;
    n += Object.keys(later()).length;
  });
  return n;
}
say(captured(values));

const want = [
  "text string 4 4 TEXT text1 116 prim text text 4 text! text 4 text text undefined text text text 4 text text 4 4 text string text~ string text string text1 4 text string 4 text string 4 text1 string\n string 0 0  1 NaN prim   0 !   string  undefined  string empty  0   0 0  string  string  string 1 0  string 0  string 0 1 string\nabc string 3 3 ABC abc1 97 prim abc abc 3 abc! abc 3 abc abc undefined abc abc abc 3 abc abc 3 3 abc string abc~ string abc string abc1 3 abc string 3 abc string 3 abc1 string\n0 number 1 number undefined prim 1 0 0 undefined 0! 0 0 number 0 undefined 0 number 0 0 0 0 turned 0 -1 0 number 1 0 number 1 number 0 number 0 number 0 number 0 number 0 number 1 number\n1 number 1 number undefined prim 2 2 1 undefined 1! 1 1 number 1 undefined 1 1 1 1 2 turned 1 0 1 number 2 1~ number 2 number 1 number 1 number 1 number 1 number 1 number 2 number\n2 number 1 number undefined prim 3 4 2 undefined 2! 2 undefined 2 2 undefined 2 2 2 2 2 turned 2 1 2 number 3 2~ number 3 number 3 undefined 2 number 2 number 2 number 2 number 3 number\n5 number 1 number undefined prim 6 10 5 undefined 5! 5 5 number 5 undefined 5 5 5 5 5 turned 5 4 5 number 6 5~ number 6 number 6 undefined 5 number 5 number 5 number 5 number 6 number\nNaN number 3 number undefined prim NaN NaN NaN undefined NaN! NaN NaN number NaN undefined NaN number NaN NaN NaN NaN NaN NaN NaN number NaN NaN number NaN number NaN number NaN number NaN number NaN number NaN number NaN number\n-1.5 number 4 number undefined prim -0.5 -3 -1.5 undefined -1.5! -1.5 -1.5 number -1.5 undefined -1.5 -1.5 -1.5 -1.5 -1.5 -1.5 -2.5 -1.5 number -0.5 -1.5 number -0.5 number -1.5 number -1.5 number -1.5 number -1.5 number -1.5 number -0.5 number\ntrue boolean 4 boolean undefined prim true true undefined true true true boolean true undefined true true true true true true true true boolean true boolean true boolean true boolean true boolean yes true boolean true true boolean true\nfalse boolean 5 boolean undefined prim false false undefined false false false boolean false undefined false boolean false false false false false false false boolean false boolean false~ boolean false boolean false boolean no false boolean false boolean false boolean false\nnull object 4 object n prim null null undefined null null null null null null null object null null null null null null null object null object null~ object null object null object null object null object null object null object null\nundefined undefined 9 undefined u prim undefined undefined undefined undefined undefined undefined undefined undef undefined undefined undefined undefined undefined undefined undefined undefined undefined undefined undefined undefined undefined undefined undefined undefined undefined undefined undefined none undefined undefined undefined undefined undefined undefined undefined undefined\no1 object true undefined undefined object undefined undefined o1 1 undefined undefined o1 plain 1 o1 object o1 undefined o1 o1 o1 o1 o1 o1 o1 o1 object o1 object o1 object o1 object o1 object o1 object o1 object o1 object o1 object o1\no2 object false 2 undefined object number undefined o2 21+2 2 1 o2 o2 o2 object o2 undefined o2 o2 o2 o2 o2 o2 2 o2 object o2 object o2 object o2 object o2 object o2 object o2 object o2 object o2 object o2\no0 object false 0 undefined object number undefined o0 0 0 undefined o0 o0 o0 object o0 undefined o0 o0 o0 o0 o0 o0 0 o0 object o0 object o0 object o0 object o0 object o0 object o0 object o0 object o0 object o0\no3 object false undefined number object undefined undefined o3 undefined 3 undefined o3 o3 o3 object o3 number o3 o3 o3 o3 o3 o3 o3 o3 object o3 object o3 object o3 object o3 object o3 object o3 object o3 object o3 object o3\nfn function 1 function number string fn fn 0 fn fn fn function fn undefined fn fn fn fn fn fn fn fn function fn function fn function fn function fn function fn function fn function fn function fn function fn\nsym symbol 1 symbol undefined prim sym sym undefined sym sym sym symbol sym undefined sym sym sym sym sym sym sym sym symbol sym symbol sym symbol sym symbol sym symbol sym symbol sym symbol sym symbol sym symbol sym\n10 bigint 2 bigint undefined prim 10 10 undefined 10 10 10 bigint 10 undefined 10 10 10 10 10 10 10 10 bigint 10 bigint 10 bigint 10 bigint 10 bigint 10 bigint 10 bigint 10 bigint 10 bigint 10\n0 bigint 1 bigint undefined prim 0 0 undefined 0 0 0 bigint 0 undefined 0 bigint 0 0 0 0 0 0 0 bigint 0 bigint 0 bigint 0 bigint 0 bigint 0 bigint 0 bigint 0 bigint 0 bigint 0\no object false undefined undefined object undefined undefined o undefined undefined undefined o o o object o undefined o o o o o o o o object o object o object o object o object o object o object o object o object o\no object false undefined undefined object undefined undefined o undefined undefined undefined o o o object o undefined o o o o o o o o object o object o object o object o object o object o object o object o object o\no object false undefined undefined object undefined undefined o undefined undefined undefined o plain undefined o object o undefined o o o o o o o o object o object o object o object o object o object o object o object o object o",
  '29'
];
want.forEach((x, i) => { if (said[i] !== x) throw new Error(`line ${i + 1}: ${said[i]} instead of ${x}`); });
