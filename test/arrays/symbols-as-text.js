// symbols are no text where a list becomes one, and when it is sorted without a function
const late = process.argv.length > 100;
const symbol = late ? 'x' : Symbol('a'), big = late ? 'x' : 5n, parsed = JSON.parse(late ? '1' : '{"a":1}');
const wrong = [];
const throws = (name, f) => {
  let r;
  try { r = f(); } catch (e) { r = e; }
  if (!(r instanceof TypeError) || r.message !== 'Cannot convert a Symbol value to a string') wrong.push(`${name}: ${typeof r === 'object' ? r.message ?? r.length : typeof r}`);
};
const is = (name, a, b) => { if (a !== b) wrong.push(`${name}: ${a}`); };
throws('join', () => [ symbol ].join());
throws('join of more', () => [ 1, symbol, 2 ].join('-'));
throws('String', () => String([ symbol ]));
throws('sum', () => [ symbol ] + '');
throws('template', () => `${[ symbol ]}`);
throws('in another', () => [ [ symbol ] ].join());
throws('next to unknown ones', () => [ parsed.b, symbol ].join());
throws('from unknown', () => { const o = {}; o[late ? 'b' : 'a'] = symbol; return [ o.a, 1 ].join(); });
throws('sort', () => [ symbol, symbol ].sort());
throws('sort with texts', () => [ 'b', symbol, 'a' ].sort());
throws('sort of many', () => { const l = []; for (let i = 0; i < 20; i++) l.push(symbol); return l.sort(); });
throws('toSorted', () => [ symbol, symbol ].toSorted());
is('sort of one', [ symbol ].sort().length, 1);
is('sort with a function', [ symbol, symbol ].sort(() => 0).length, 2);
is('String of one', [ symbol, symbol ].map(String).join(), 'Symbol(a),Symbol(a)');
is('BigInts', [ big, [ big ], 1.5, null, undefined ].join(), '5,5,1.5,,');
is('unknown BigInts', (() => { const o = {}; o[late ? 'b' : 'a'] = big; return [ o.a, parsed.a, parsed ].join('-'); })(), '5-1-[object Object]');
is('order of BigInts', [ big, 10n, 9n ].sort().join(), '10,5,9');
is('order of texts and numbers', [ 'b', 10, 9, 'a', true, null, 1.5 ].sort().join(), '1.5,10,9,a,b,,true');
if (wrong.length) throw new Error(wrong.join('\n'));
