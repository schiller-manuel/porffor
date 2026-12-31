// integers that can be missing and are asked for first
const check = (name, got, want) => { if (got !== want) throw new Error(`${name}: got ${got}, want ${want}`); };
const P = JSON.parse('[ 0, 1, 2, 3, 40 ]');

const make = (level, room) => ({ level, room });
const others = [ make(P[3], P[0]), make(undefined, P[2]), make(P[0], undefined), make(undefined, undefined), make(P[4], P[1]) ];
const or = (o, n) => {
  const level = o.level || 6;
  let s = 0;
  for (let i = 0; i < n; i++) s = s * 3 + level & 0xffff;
  return s;
};
const orZero = (o, n) => {
  let at = o.room || 0;
  for (let i = 0; i < n; i++) at += i;
  return at;
};
const when = (o, n) => {
  let s = 0;
  for (let i = 0; i < n; i++) { if (o.level) s += o.level; if (!o.room) s += 100; }
  return s;
};
const picked = (o, n) => {
  let s = 0;
  for (let i = 0; i < n; i++) s += o.level ? o.level * i : i;
  return s;
};
const all = f => others.map(o => f(o, P[4])).join();
check('or', all(or), '56368,47200,47200,47200,8832');
check('or zero', all(orZero), '780,782,780,780,781');
check('when', all(when), '4120,0,4000,4000,1600');
check('picked', all(picked), '2340,780,780,780,31200');

// arguments
const sum = (n, from, by) => { let s = from || 0; const step = by || 1; for (let i = 0; i < n; i++) s += step; return s; };
check('arguments', [ sum(P[3]), sum(P[3], P[4]), sum(P[3], P[0], P[2]), sum(P[3], undefined, P[4]) ].join(), '3,43,6,120');

// objects anything can have written to
const known = JSON.parse('{}');
const back = o => { known.o = o; return known[Object.keys(known)[0]]; };
check('unknown', others.map(o => [ or(back(o), P[2]), orZero(back(o), P[3]), when(back(o), P[1]), picked(back(o), P[3]) ].join(' ')).join(), '12 3 103 9,24 5 0 3,24 3 100 3,24 3 100 3,160 4 40 120');
const odd = make(P[3], P[0]);
back(odd)[Object.keys({ level: 1 })[0]] = '5';
check('a text', [ or(back(odd), P[1]), picked(back(odd), P[3]) ].join(), '5,15');

// dictionaries: every name is missing at first
const words = String(JSON.parse('"a b a c a  b a a toString"')).split(' ');
const few = []; for (let i = 0; i < 9; i++) few.push(words[i] + 1);
const text = d => Object.keys(d).map(k => k + (Object.is(d[k], -0) ? '-0' : d[k])).join();
const count = list => { const d = {}; for (let i = 0; i < list.length; i++) d[list[i]] = (d[list[i]] || 0) + 1; return text(d); };
const down = list => { const d = {}; for (let i = 0; i < list.length; i++) d[list[i]] = (d[list[i]] || 3) - 1; return text(d); };
const large = list => { const d = {}; for (let i = 0; i < list.length; i++) d[list[i]] = (d[list[i]] || 2 ** 29) * 2; return text(d); };
const halves = list => { const d = {}; for (let i = 0; i < list.length; i++) d[list[i]] = (d[list[i]] || 6) / 2; return text(d); };
const signs = list => { const d = {}; for (let i = 0; i < list.length; i++) d[list[i]] = (d[list[i]] || 1) * (i & 2 ? 0 : -1); return text(d); };
const kept = list => { const d = {}; let s = 0; for (let i = 0; i < list.length; i++) { const v = d[list[i]]; if (!v) d[list[i]] = i; else { s += v; d[list[i]] = v + 1; } } return s + ' ' + text(d); };
const mixed = list => { const d = {}; for (let i = 0; i < list.length; i++) { const k = list[i]; d[k] = d[k] ? d[k] + (i > 6 ? 'x' : i) : i === 5 ? null : 1; } return text(d); };
check('count', count(few), '11,a15,b12,c11');
check('count, inherited', count(words), 'a5,b2,c1,1,toStringfunction toString() { [native code] }1');
check('count down', down(few), '12,a11,b11,c12');
check('large', large(few), '11073741824,a117179869184,b12147483648,c11073741824');
check('halves', halves(few), '13,a10.1875,b11.5,c13');
check('signs', signs(few), '1-1,a1-1,b1-0,c10');
check('kept', kept(few), '10 15,a15,b12,c13');
check('mixed', mixed(few), '1null,a17xx,b17,c11');
const start = JSON.parse('{ "a1": 0, "b1": 2147483647, "c1": "1", "1": -1.5 }');
const into = (d, list) => { let s = 0; for (let i = 0; i < list.length; i++) { const v = d[list[i]] || 0; s += v; d[list[i]] = v + 1; } return s + ' ' + text(d); };
check('what is there', into(start, few), '214748364812-1.5214748364834 1-0.5,a15,b12147483649,c111');
