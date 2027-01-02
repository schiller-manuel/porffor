// what is at a place of a constant array: until something changes it, however that happens
let count = 0;
const check = (name, got, want) => {
  count++;
  if (String(got) !== want) throw new Error(`${count} ${name}: ${got} instead of ${want}`);
};
const none = String(Date.now()).slice(99), num = none.length, never = num > 0;
const show = v => typeof v === 'string' ? `"${v}"` : typeof v === 'object' && v !== null ? 'object' : String(v);
const mixed = [ 'a1b2', 7, null, undefined, true, 2.5, /(\d)b/, x => x + 1, [ 1, 2 ], { k: 'v' } ];
const a = i => [ mixed[0], mixed[1], mixed[2], mixed[3], mixed[4], mixed[5], mixed[9].k, mixed[8][1] ].map(show)[i];

check('text', a(0), '"a1b2"');

const zeros = [ 5, -0 ], pairs = [ [ 5, -0 ] ];
check('the sign of a zero', [ 1 / zeros[1], 1 / pairs[0][1], Object.is(zeros[1], -0) ], '-Infinity,-Infinity,true');
check('number', a(1), '7');
check('null', a(2), 'null');
check('undefined', a(3), 'undefined');
check('boolean', a(4), 'true');
check('fraction', a(5), '2.5');
check('object', a(6), '"v"');
check('array', a(7), '2');
check('call', show(mixed[7](4 + num)), '5');
check('match', (mixed[0] + none).match(mixed[6])[1], '1');
check('behind the end', show(mixed[10]), 'undefined');
check('negative', show(mixed[-1]), 'undefined');
check('half', show(mixed[0.5]), 'undefined');
check('no index', show(mixed['x' + none]), 'undefined');
check('index as text', show(mixed['1']), '7');

// patterns made one after the other, as packages do
const patterns = [], names = {};
const pattern = (name, source, all) => { names[name] = patterns.length; patterns.push(new RegExp(source, all ? 'g' : undefined)); };
pattern('digits', '(\\d+)\\.(\\d+)');
pattern('all', '[a-c]', true);
pattern('word', '^\\s*(\\w+)');
const parts = (text, name) => { const m = text.trim().match(patterns[names[name]]); return m ? m.join('|') : 'none'; };
const version = text => { const m = text.match(patterns[names.digits]); return m ? +m[1] * 100 + +m[2] : -1; };
check('version', show(version('v12.34' + none)), '1234');
check('no version', show(version('v12' + none)), '-1');
check('all', ('abcabx' + none).match(patterns[names.all]).join(), 'a,b,c,a,b');
check('by name', parts(' ab cd ' + none, 'word') + parts(' 1.2 ' + none, 'digits') + parts('xaybz' + none, 'all'), 'ab|ab1.2|1|2a|b');

// each of these changes one
const store = [ 1, 2, 3 ], push = [ 1, 2, 3 ], pop = [ 1, 2, 3 ], shift = [ 1, 2, 3 ], unshift = [ 1, 2, 3 ], splice = [ 1, 2, 3 ],
  sort = [ 3, 1, 2 ], reverse = [ 1, 2, 3 ], fill = [ 1, 2, 3 ], copy = [ 1, 2, 3 ], cut = [ 1, 2, 3 ], remove = [ 1, 2, 3 ],
  define = [ 1, 2, 3 ], getter = [ 1, 2, 3 ], assign = [ 1, 2, 3 ], taken = [ 1, 2, 3 ], loop = [ 1, 2, 3 ], more = [ 1, 2, 3 ],
  reflect = [ 1, 2, 3 ], called = [ 1, 2, 3 ], given = [ 1, 2, 3 ], unknown = [ 1, 2, 3 ], frozen = [ 1, 2, 3 ];
const all = () => [
  store[0], store[1],  push[2], push[3],  pop[1], pop[2],  shift[0], shift[2],  unshift[0], unshift[1],  splice[0], splice[1],
  sort[0], sort[2],  reverse[0], reverse[1],  fill[0], fill[1],  copy[0], copy[1],  cut[0], cut[1],  remove[0], remove[1],
  define[0], define[1],  getter[0], getter[1],  assign[0], assign[1],  taken[0], taken[1],  loop[0], loop[1],  more[0], more[1],
  reflect[0], reflect[1],  called[0], called[1],  given[0], given[1],  unknown[0], unknown[1],  frozen[0], frozen[1],
].map(show).join();
const before = all();
check('before', before, '1,2,3,undefined,2,3,1,3,1,2,1,2,3,2,1,2,1,2,1,2,1,2,1,2,1,2,1,2,1,2,1,2,1,2,1,2,1,2,1,2,1,2,1,2,1,2');
const put = (list, v) => { list[num] = v; };
const text = x => x + none;
// also known to be reached later than the code that relies on what they hold
if (before[num] === '1') setTimeout(() => {
  store[num] = text('s');
  push.push(text('p'));
  pop.pop();
  shift.shift();
  unshift.unshift(text('u'));
  splice.splice(num, 1, text('x'), 9);
  sort.sort((x, y) => x - y - num);
  reverse.reverse();
  fill.fill(text('f'), num, 1);
  copy.copyWithin(num, 1, 2);
  cut.length = 1 + num;
  delete remove[num];
  Object.defineProperty(define, num, { value: text('d') });
  Object.defineProperty(getter, num, { get: () => text('g') });
  Object.assign(assign, [ text('a') ]);
  [ taken[num], taken[1 + num] ] = [ text('t'), 8 ];
  for (loop[num] of [ 5, text('l') ]);
  more[num]++;
  Reflect.set(reflect, num, text('r'));
  Array.prototype.unshift.call(called, text('c'));
  put(given, text('v'));
  JSON.parse('[{"f":1}]', function (k, v) { if (k === 'f') unknown[k.length - 1] = this; return v; });
  Object.freeze(frozen);
  check('after', all(), '"s",2,3,"p",2,undefined,2,undefined,"u",1,"x",9,1,3,3,2,"f",2,2,2,1,undefined,undefined,2,"d",2,"g",2,"a",2,"t",8,"l",2,2,2,"r",2,"c",1,"v",2,object,2,1,2');
  if (never) mixed[num] = none;
  console.log('ok');
});
check('not yet', all(), '1,2,3,undefined,2,3,1,3,1,2,1,2,3,2,1,2,1,2,1,2,1,2,1,2,1,2,1,2,1,2,1,2,1,2,1,2,1,2,1,2,1,2,1,2,1,2');
