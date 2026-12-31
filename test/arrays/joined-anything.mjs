// lists of anything are made text, also with BigInts and symbols
const said = [], say = (...a) => { said.push(a.map(x => x === null ? 'null' : typeof x === "bigint" ? x + "n" : typeof x === "object" ? JSON.stringify(x, (k, v) => typeof v === "bigint" ? v + "n" : v) : String(x)).join(' ')); };
const late = process.argv.length > 100, any = JSON.parse(late ? '1' : '{"a":[1,"x",null,true,{"b":2}]}');
class Point { constructor(x) { this.x = x; } toString() { return `<${this.x}>`; } }
class Plain { constructor(x) { this.x = x; } }
const run = f => { try { return f(); } catch (e) { return e instanceof TypeError ? 'TypeError' : 'other ' + e; } };
const lists = [ [ 1n, 2n ], [ 1, 'a', 5n, null, undefined, true ], [ new Point(1), new Point(2) ], [ new Plain(3), [ 1, [ 2n, 3 ] ], new Point(4) ], [ any, any.a, 1, 'é→' ], [ late ? 1 : 'x', Symbol('s') ], [ [ Symbol('t') ] ], [], [ , 1, , ], [ { toString: () => 5 } ], [ { toString: () => ({}) } ], [ { toString() { throw 'own'; } } ], any.a, [ Object(1n), Object('s') ], [ -0, NaN, 1e21, 0.1 ] ];
for (const l of lists) say(run(() => l.join()), '|', run(() => l.join(' - ')), '|', run(() => '' + l), '|', run(() => `${l}`), '|', run(() => String(l)), '|', run(() => l.toString()), '|', run(() => [ l, 1 ].join('+')));
const mixed = k => k % 5 === 0 ? 1n : k % 5 === 1 ? 'a' + k : k % 5 === 2 ? new Point(k) : k % 5 === 3 ? any : k;
let n = 0; for (let k = 0; k < 40; k++) { const l = [ mixed(k), mixed(k + 1), mixed(k + 2) ]; n += l.join(';').length + ('' + l).length + `${[ k, BigInt(k) ]}`.length; }
say(n);
const deep = [ 1n ]; for (let k = 0; k < 5; k++) deep.push([ ...deep ]); deep.push(deep); say(String(deep).length, deep.join('').slice(0, 40));
let caught = 0; for (let k = 0; k < 10; k++) try { [ k, k % 3 ? 'x' : Symbol('q' + k) ].join(); } catch (e) { caught += e.message.length; } say(caught);

const want = [
  '1,2 | 1 - 2 | 1,2 | 1,2 | 1,2 | 1,2 | 1,2+1',
  '1,a,5,,,true | 1 - a - 5 -  -  - true | 1,a,5,,,true | 1,a,5,,,true | 1,a,5,,,true | 1,a,5,,,true | 1,a,5,,,true+1',
  '<1>,<2> | <1> - <2> | <1>,<2> | <1>,<2> | <1>,<2> | <1>,<2> | <1>,<2>+1',
  '[object Object],1,2,3,<4> | [object Object] - 1,2,3 - <4> | [object Object],1,2,3,<4> | [object Object],1,2,3,<4> | [object Object],1,2,3,<4> | [object Object],1,2,3,<4> | [object Object],1,2,3,<4>+1',
  "[object Object],1,x,,true,[object Object],1,é→ | [object Object] - 1,x,,true,[object Object] - 1 - é→ | [object Object],1,x,,true,[object Object],1,é→ | [object Object],1,x,,true,[object Object],1,é→ | [object Object],1,x,,true,[object Object],1,é→ | [object Object],1,x,,true,[object Object],1,é→ | [object Object],1,x,,true,[object Object],1,é→+1",
  'TypeError | TypeError | TypeError | TypeError | TypeError | TypeError | TypeError',
  'TypeError | TypeError | TypeError | TypeError | TypeError | TypeError | TypeError',
  ' |  |  |  |  |  | +1',
  ',1, |  - 1 -  | ,1, | ,1, | ,1, | ,1, | ,1,+1',
  '5 | 5 | 5 | 5 | 5 | 5 | 5+1',
  'TypeError | TypeError | TypeError | TypeError | TypeError | TypeError | TypeError',
  'other own | other own | other own | other own | other own | other own | other own',
  '1,x,,true,[object Object] | 1 - x -  - true - [object Object] | 1,x,,true,[object Object] | 1,x,,true,[object Object] | 1,x,,true,[object Object] | 1,x,,true,[object Object] | 1,x,,true,[object Object]+1',
  '1,s | 1 - s | 1,s | 1,s | 1,s | 1,s | 1,s+1',
  '0,NaN,1e+21,0.1 | 0 - NaN - 1e+21 - 0.1 | 0,NaN,1e+21,0.1 | 0,NaN,1e+21,0.1 | 0,NaN,1e+21,0.1 | 0,NaN,1e+21,0.1 | 0,NaN,1e+21,0.1+1',
  '1506',
  '64 111,11,1,1,11,1,1,1,1,1,1,11,1,1,1,1,1,1',
  '164'
];
want.forEach((x, i) => { if (said[i] !== x) throw new Error(`line ${i + 1}: ${said[i]} instead of ${x}`); });
