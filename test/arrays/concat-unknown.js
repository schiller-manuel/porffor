
// what is only known to be an object can be a list: concat and flat then give what it holds, which can be anything
const check = (name, got, want) => { if (got !== want) throw new Error(`${name}: ${got} instead of ${want}`); };
const unknown = x => process.argv.length > 90 ? null : x;
const lists = unknown(JSON.parse('[[1,2],["t",true,null],{"a":1},[[3],"u"],[]]'));

// each asks for the kinds itself, so that nothing else tells what they are
const kinds = [
  x => { if (typeof x !== 'object') return ''; let r = ''; for (const y of [ 'a' ].concat(x)) r += typeof y === 'number' ? 'n' : typeof y === 'string' ? 's' : typeof y === 'boolean' ? 'b' : typeof y === 'object' ? 'o' : '?'; return r; },
  x => { if (typeof x !== 'object') return ''; let r = ''; for (const y of [].concat(x, [ 'a' ], x)) r += typeof y === 'number' ? 'n' : typeof y === 'string' ? 's' : typeof y === 'boolean' ? 'b' : typeof y === 'object' ? 'o' : '?'; return r; },
  x => { if (typeof x !== 'object') return ''; let r = ''; for (const y of [ x, 'a' ].flat()) r += typeof y === 'number' ? 'n' : typeof y === 'string' ? 's' : typeof y === 'boolean' ? 'b' : typeof y === 'object' ? 'o' : '?'; return r; },
  x => { if (typeof x !== 'object') return ''; let r = ''; for (const y of [ 1 ].flatMap(() => x)) r += typeof y === 'number' ? 'n' : typeof y === 'string' ? 's' : typeof y === 'boolean' ? 'b' : typeof y === 'object' ? 'o' : '?'; return r; },
  x => { if (typeof x !== 'object') return ''; let r = ''; for (const y of [ x, 'a' ][unknown('flat')]()) r += typeof y === 'number' ? 'n' : typeof y === 'string' ? 's' : typeof y === 'boolean' ? 'b' : typeof y === 'object' ? 'o' : '?'; return r; },
  x => { if (typeof x !== 'object') return ''; let r = ''; for (const y of [ 'a' ][unknown('concat')](x)) r += typeof y === 'number' ? 'n' : typeof y === 'string' ? 's' : typeof y === 'boolean' ? 'b' : typeof y === 'object' ? 'o' : '?'; return r; }
];
const all = [];
for (const f of kinds) all.push(lists.map(f).join(' '));
check('concat', all[0], 'snn ssbo so sos s');
check('concat of two', all[1], 'nnsnn sbossbo oso ossos s');
check('flat', all[2], 'nns sbos os oss s');
check('flatMap', all[3], 'nn sbo o os ');
check('flat by name', all[4], 'nns sbos os oss s');
check('concat by name', all[5], 'snn ssbo so sos s');

const total = x => {
  let s = 0;
  if (x instanceof Array) for (const y of [ 1 ].concat(x)) s += typeof y === 'number' ? y : 100;
  return s;
};
check('known by instanceof', lists.map(total).join(), '4,301,0,201,1');
console.log('fine');
