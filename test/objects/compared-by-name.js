// functions of the language read under a name only known at runtime are the ones read by their own name
const check = (name, got, want) => { if (String(got) !== want) throw new Error(`${name}: got ${String(got)}, expected ${want}`); };
const other = process.argv.length > 5, text = (...parts) => { let r = ''; for (const x of parts) r += other ? 'x' : x; return r; };
const get = (o, k) => o[k], values = text('val', 'ues'), max = text('m', 'ax'), keys = text('ke', 'ys');
const set = new Set([ 3 ]), list = [ 1 ], map = new Map([ [ 1, 2 ] ]);

check('===', [ get(set, values) === set.values, get(list, values) === list.values, get(map, values) === map.values, list[values] === list.values, Math[max] === Math.max, Object[keys] === Object.keys ], 'true,true,true,true,true,true');
check('!==', [ get(set, values) !== set.values, get(set, values) !== list.values, get(list, keys) !== list.values, Math[max] !== Math.min, Object[keys] !== Object.values ], 'false,true,true,true,true');
check('two names', [ get(set, values) === get(set, text('valu', 'es')), get(set, values) === get(list, values), Math[max] === get(Math, max) ], 'true,false,true');

const f = get(set, values);
let at = 'none';
switch (f) { case list.values: at = 'list'; break; case set.values: at = 'set'; break; }
check('switch', at, 'set');
check('searched', [ [ list.values, set.values ].indexOf(f), [ list.values, set.values ].includes(f), new Set([ list.values, set.values ]).has(f), Object.is(f, set.values) ], '1,true,true,true');
// what is known after the comparison
const call = f => f === set.values ? [ ...f.call(set) ] : f === Math.max ? f(1, 2) : typeof f === 'function' ? 'another' : 'none';
check('called', [ call(f), call(Math[max]), call(Object[keys]), call(Math[text('no', 'ne')]) ], '3,2,another,none');
