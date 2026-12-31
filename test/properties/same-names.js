// keys only known at runtime find what is called like them: NaN, -1, -Infinity, undefined, '1.5' and 1.5
let bad = '';
const check = (name, got, want) => { if (got !== want) bad += `${name}: ${got} instead of ${want}\n`; };
const early = { '-1': 5, NaN: 6, 7: 8 };
const P = JSON.parse('[ 0.5, 1.5, 2.5, 7, -1, 0 ]'), far = P[3] | 0, no = P[0] > 1, yes = P[0] < 1;
const own = []; for (let i = 0; i < 6; i++) own.push(+P[i]);
const [ half, more, , seven, below, zero ] = own, none = own[far], nan = half - none;
const text = (...l) => l.map(String).join();

{
  const get = k => early[k];
  check('made early', text(get(below), get(nan), get(seven), get(half)), '5,6,8,undefined');
}
{
  const t = { undefined: 1, NaN: 2, 1.5: 3, 2: 4, Infinity: 5, '-Infinity': 6, '-1': 7 }, get = k => t[k];
  check('missing or number', text(get(none), get(nan), get(more), get(more + half), get(1 / zero), get(-1 / zero), get(below), get(half)), '1,2,3,4,5,6,7,undefined');
}
{
  const t = { '-1': 5, 1.5: 6 }, get = k => t[k];
  check('negative', text(get(below), get(more), get(half)), '5,6,undefined');
}
{
  const t = { Infinity: 5, '-Infinity': 7, 1.5: 6 }, get = k => t[k];
  check('infinite', text(get(1 / zero), get(-1 / zero), get(more)), '5,7,6');
}
{
  const t = { NaN: 5, 1.5: 6 }, get = k => t[k];
  check('NaN', text(get(nan), get(more)), '5,6');
}
{
  const t = { '1.50': 1, '-0': 2, 1.5: 3, 0: 4 }, get = k => t[k];
  check('names of no number', text(get(more), get(-zero), get(zero), get(half)), '3,4,4,undefined');
}
{
  const t = { undefined: 5, a: 6 }, get = k => t[k];
  check('undefined', text(get(none), get(more)), '5,undefined');
}
{
  const t = { '-1': 5, 1: 6 }, get = k => t[k | 0];
  check('negative integer', text(get(below), get(more), get(half)), '5,6,undefined');
}
{
  const t = {}, set = (k, v) => { t[k] = v; };
  set(none, 5); set(nan, 6); set(more, 7); set(below, 8);
  check('new names', JSON.stringify(t) + text(t.undefined, t.NaN, t[1.5], t[-1]), '{"undefined":5,"NaN":6,"1.5":7,"-1":8}5,6,7,8');
}
{
  const t = { '-1': 5, 1: 6 }, set = (k, v) => { t[k | 0] = v; };
  set(below, 9); set(more, 8);
  check('writes negative', JSON.stringify(t), '{"1":8,"-1":9}');
}
{
  const t = { NaN: 5, 1.5: 6, '-Infinity': 7 }, set = (k, v) => { t[k] = v; };
  set(nan, 9); set(more, 8); set(-1 / zero, 3);
  check('writes NaN', JSON.stringify(t) + text(t.NaN, t['-Infinity']), '{"NaN":9,"1.5":8,"-Infinity":3}9,3');
}
{
  const t = { '-1': 5, 1.5: 6, NaN: 8 };
  check('there', text(below in t, more in t, half in t, nan in t, t.hasOwnProperty(below), Object.hasOwn(t, nan)), 'true,true,false,true,true,true');
  const drop = k => delete t[k];
  drop(below); drop(nan);
  check('deleted', JSON.stringify(t), '{"1.5":6}');
}
{
  const t = { '-1': () => 5, 1.5: () => 6, NaN: () => 8, undefined: () => 9 }, call = k => t[k]();
  check('called', text(call(below), call(more), call(nan)), '5,6,8');
  const other = b => { const k = b ? none : nan; return t[k](); };
  check('called by NaN or undefined', text(other(yes), other(no)), '9,8');
}
{
  const l = [ 1, 2, 3 ]; l[-1] = 7; l.NaN = 8; l.undefined = 9;
  const get = k => l[k], or = b => { const k = b ? none : zero; return l[k]; };
  check('list', text(get(below), get(nan), get(more - half), get(half)), '7,8,2,undefined');
  check('list by undefined', text(or(yes), or(no)), '9,1');
}
{
  class C { static NaN = 4; static 1.5 = 3; static '-1' = 2; static undefined = 1; }
  const get = k => C[k], or = b => { const k = b ? none : more; return C[k]; };
  check('static', text(get(below), get(more), get(nan)), '2,3,4');
  check('static by undefined', text(or(yes), or(no)), '1,3');
}
{
  class A { constructor(x) { this.x = x; } get(k) { return this[k]; } set(x) { this.NaN = x; this[-1] = 4; } }
  const a = new A(half), before = text(a.get(nan), a.get(below));
  a.set(seven);
  check('named later', before + ',' + text(a.get(nan), a.get(below), a.get(half)), 'undefined,undefined,7,4,undefined');
}

// texts and other values with one name
{
  const t = { 1.5: 1, a: 2, 2.5: 3 }, get = b => { const k = b ? '1.5' : own[2]; return t[k]; };
  check('text or number', text(get(yes), get(no)), '1,3');
}
{
  const t = { undefined: 4, a: 2 }, get = b => { const k = b ? 'undefined' : undefined; return t[k]; };
  check('text or undefined', text(get(yes), get(no)), '4,4');
}
{
  const t = { null: 4, true: 5, false: 6, undefined: 7 };
  const get = (b, c) => { const k = b ? c ? 'null' : null : c ? 'true' : b === c; return t[k]; }, or = (b, c) => { const k = b ? c ? 'false' : 'true' : b; return t[k]; };
  check('text, null and booleans', text(get(yes, yes), get(no, yes), get(yes, no), get(no, no), or(yes, yes), or(yes, no), or(no, no)), '4,5,4,5,6,5,6');
}
{
  const t = { 1.5: 1, 2.5: 2, a: 3 }, set = (b, v) => { const k = b ? '1.5' : more; t[k] = v; };
  set(yes, 5); const first = JSON.stringify(t); set(no, 6);
  check('writes text or number', first + JSON.stringify(t), '{"1.5":5,"2.5":2,"a":3}{"1.5":6,"2.5":2,"a":3}');
}
{
  const t = { undefined: 1, a: 3 }, set = (b, v) => { const k = b ? 'undefined' : undefined; t[k] = v; };
  set(yes, 5); const first = JSON.stringify(t); set(no, 6);
  check('writes text or undefined', first + JSON.stringify(t), '{"undefined":5,"a":3}{"undefined":6,"a":3}');
}
{
  const t = { null: () => 1, NaN: () => 2, a: () => 3 };
  const call = b => { const k = b ? 'null' : null; return t[k](); }, other = b => { const k = b ? 'NaN' : nan; return t[k](); };
  check('called by text or value', text(call(yes), call(no), other(yes), other(no)), '1,1,2,2');
}
{
  const t = { 1: 5, a: 3 }, get = b => { const k = b ? '1' : 1n; return t[k]; }, all = (b, c) => { const k = b ? c ? 'a' : 1n : c ? 1 : '1'; return t[k]; };
  check('text or big integer', text(get(yes), get(no), all(yes, yes), all(yes, no), all(no, yes), all(no, no)), '5,5,3,5,5,5');
  const set = (b, v) => { const k = b ? 'a' : 1n; t[k] = v; };
  set(yes, 1); set(no, 2);
  check('writes text or big integer', JSON.stringify(t), '{"1":2,"a":1}');
}

if (bad) throw new Error(bad);
