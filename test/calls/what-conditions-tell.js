const said = [], say = (...a) => { said.push(a.map(x => x === null ? 'null' : typeof x === "bigint" ? x + "n" : typeof x === "object" ? JSON.stringify(x, (k, v) => typeof v === "bigint" ? v + "n" : v) : String(x)).join(' ')); };
const isObject = x => typeof x === 'object' && x !== null;
const isText = x => typeof x === 'string';
class Point { constructor(x) { this.x = x; } get size() { return this.x * 2; } }
const values = [ 'text', '', 'abc', 0, 1, 2.5, NaN, true, false, null, undefined, { a: 1, x: 5 }, [ 1, 2 ], [], new Point(3), function f() {}, Symbol('s'), 10n, /x/ ];
const show = x => typeof x === 'symbol' ? 'sym' : typeof x === 'function' ? 'fn' : typeof x === 'object' && x !== null ? 'o' + (Array.isArray(x) ? x.length : x.a ?? x.x ?? '') : String(x);
const kind = v => {
  const t = typeof v;
  switch (t) {
    case 'number': return Number.isNaN(v) ? 'nan' : v + 1;
    case 'object': {
      if (v === null) return 'null';
      if (Array.isArray(v)) return 'array' + v.length;
      if (v && Object.getPrototypeOf(v) !== Object.prototype && 'constructor' in v && v.constructor) return v.constructor.name;
      return Object.keys(v).join();
    }
    case 'string': case 'symbol': return t.length + (t === 'string' ? v.length : 0);
  }
  return t;
};
const direct = v => {
  switch (typeof v) {
    case 'string': return v.toUpperCase();
    case 'boolean': return v ? 1 : 0;
    case 'undefined': v = 'none';
    case 'function': return typeof v === 'string' ? v : 'function';
    default: return show(v);
  }
};
const constants = v => {
  switch (v) {
    case 1: return v + 1;
    case 'abc': return v.length;
    case null: return String(v);
    case undefined: return 'undef' + v;
    case true: case false: return v ? 'T' : 'F';
    default: return show(v);
  }
};
const stored = v => {
  const text = typeof v === 'string', list = Array.isArray(v), thing = isObject(v), number = typeof v === 'number' && v === v, none = v == null;
  const either = text || list, not = !thing, big = number && v > 1;
  const out = [];
  if (text) out.push(v.length); else out.push(typeof v);
  if (list) out.push(v.length); else out.push('-');
  if (thing) out.push(typeof v.x); else out.push(show(v));
  if (number) out.push(v * 2); else out.push('nn');
  if (none) out.push(v); else out.push(show(v));
  if (either) out.push(v.length); else out.push(show(v));
  if (not) out.push(show(v)); else out.push('x' in v);
  if (big) out.push(v - 1); else out.push('small');
  let w = v;
  const late = typeof w === 'string';
  w = 5;
  if (late) out.push(w + 1); else out.push(w - 1);
  return out.map(show).join('/');
};
const values2 = v => [
  typeof v === 'object' && v !== null && v.x, isObject(v) && v.x, v && typeof v === 'object' && v.size, v === null || typeof v !== 'object' || v.length,
  (typeof v === 'string' || typeof v === 'number') && v + 1, !(typeof v === 'string') || v.length, v != null && v.x, v == null || v.x, isText(v) ? v.length : isObject(v) ? v.x : show(v),
  isObject(v) === true && v.x, isObject(v) !== false && v.x, isText(v) === false || v.length, !!isText(v) && v.length, Boolean(v) ? show(v) : String(v), Boolean(v) === false ? String(v) : typeof v,
  typeof v === 'string' === true && v.length, typeof v === 'string' !== true || v.length, (v instanceof Point) === true ? v.size : 'no', v instanceof Point && v.size
].map(show).join('|');
const changed = v => {
  let r = 0;
  if (typeof v === 'string' && (v = v.length) > 2) r = v + 1;
  if (typeof v === 'number') r += v;
  while (typeof v === 'number') { v = v > 0 ? v - 1 : null; r++; if (r > 50) break; }
  return r + typeof v;
};
const closures = v => {
  const isIt = typeof v === 'object';
  const f = () => isIt ? v === null ? 'null' : typeof v.x : show(v);
  if (isIt && v !== null) return f() + v.x;
  return f();
};
for (const v of values) say(show(v), kind(v), direct(v), constants(v), stored(v), values2(v), changed(v), closures(v));
const text = Object.getPrototypeOf('a');
text.shout = function () { return this.toUpperCase() + '!'; };
say('abc'.shout(), Object.getPrototypeOf(5) === Number.prototype, Object.getPrototypeOf(true) === Boolean.prototype, Object.getPrototypeOf(Symbol()) === Symbol.prototype, Object.getPrototypeOf(5n) === BigInt.prototype);
Object.setPrototypeOf(Object.getPrototypeOf(5), { twice() { return this * 2; } });
say((21).twice(), typeof (5).toFixed);
for (const v of [ 'a', 1, null, undefined, [], {}, new Point(1), () => 1 ]) { try { const p = Object.getPrototypeOf(v); say(p === null, p === Object.prototype, p === Array.prototype, p === Point.prototype, p === Function.prototype); } catch (e) { say(e.name); } }

const want = [
  'text 10 TEXT text 4/-/text/nn/text/4/text/small/6 false|false|false|true|text1|4|undefined|undefined|4|false|false|4|4|text|string|4|4|no|false 14object text',
  ' 6   0/-//nn//0//small/6 false|false||true|1|0|undefined|undefined|0|false|false|0|0|||0|0|no|false 1object ',
  'abc 9 ABC 3 3/-/abc/nn/abc/3/abc/small/6 false|false|false|true|abc1|3|undefined|undefined|3|false|false|3|3|abc|string|3|3|no|false 11object abc',
  '0 1 0 0 number/-/0/0/0/0/0/small/4 false|false|0|true|1|true|undefined|undefined|0|false|false|true|false|0|0|false|true|no|false 1object 0',
  '1 2 1 2 number/-/1/2/1/1/1/small/4 false|false|false|true|2|true|undefined|undefined|1|false|false|true|false|1|number|false|true|no|false 3object 1',
  '2.5 3.5 2.5 2.5 number/-/2.5/5/2.5/2.5/2.5/1.5/4 false|false|false|true|3.5|true|undefined|undefined|2.5|false|false|true|false|2.5|number|false|true|no|false 6.5object 2.5',
  'NaN nan NaN NaN number/-/NaN/nn/NaN/NaN/NaN/small/4 false|false|NaN|true|NaN|true|undefined|undefined|NaN|false|false|true|false|NaN|NaN|false|true|no|false NaNobject NaN',
  'true boolean 1 T boolean/-/true/nn/true/true/true/small/4 false|false|false|true|false|true|undefined|undefined|true|false|false|true|false|true|boolean|false|true|no|false 0boolean true',
  'false boolean 0 F boolean/-/false/nn/false/false/false/small/4 false|false|false|true|false|true|undefined|undefined|false|false|false|true|false|false|false|false|true|no|false 0boolean false',
  'null null null null object/-/null/nn/null/null/null/small/4 false|false|null|true|false|true|false|true|null|false|false|true|false|null|null|false|true|no|false 0object null',
  'undefined undefined none undefundefined undefined/-/undefined/nn/undefined/undefined/undefined/small/4 false|false|undefined|true|false|true|false|true|undefined|false|false|true|false|undefined|undefined|false|true|no|false 0undefined undefined',
  'o1 a,x o1 o1 object/-/number/nn/o1/o1/true/small/4 5|5|undefined|undefined|false|true|5|5|5|5|5|true|false|o1|object|false|true|no|false 0object number5',
  'o2 array2 o2 o2 object/2/undefined/nn/o2/2/false/small/4 undefined|undefined|undefined|2|false|true|undefined|undefined|undefined|undefined|undefined|true|false|o2|object|false|true|no|false 0object undefinedundefined',
  'o0 array0 o0 o0 object/0/undefined/nn/o0/0/false/small/4 undefined|undefined|undefined|0|false|true|undefined|undefined|undefined|undefined|undefined|true|false|o0|object|false|true|no|false 0object undefinedundefined',
  'o3 Point o3 o3 object/-/number/nn/o3/o3/true/small/4 3|3|6|undefined|false|true|3|3|3|3|3|true|false|o3|object|false|true|6|6 0object number3',
  'fn function function fn function/-/fn/nn/fn/fn/fn/small/4 false|false|false|true|false|true|undefined|undefined|fn|false|false|true|false|fn|function|false|true|no|false 0function fn',
  'sym 6 sym sym symbol/-/sym/nn/sym/sym/sym/small/4 false|false|false|true|false|true|undefined|undefined|sym|false|false|true|false|sym|symbol|false|true|no|false 0symbol sym',
  '10 bigint 10 10 bigint/-/10/nn/10/10/10/small/4 false|false|false|true|false|true|undefined|undefined|10|false|false|true|false|10|bigint|false|true|no|false 0bigint 10',
  'o RegExp o o object/-/undefined/nn/o/o/false/small/4 undefined|undefined|undefined|undefined|false|true|undefined|undefined|undefined|undefined|undefined|true|false|o|object|false|true|no|false 0object undefinedundefined',
  'ABC! true true true true',
  '42 function',
  'false false false false false',
  'false false false false false',
  'TypeError',
  'TypeError',
  'false false true false false',
  'false true false false false',
  'false false false true false',
  'false false false false true'
];
want.forEach((x, i) => { if (said[i] !== x) throw new Error(`line ${i + 1}: ${said[i]} instead of ${x}`); });
