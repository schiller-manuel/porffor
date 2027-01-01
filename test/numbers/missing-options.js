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
