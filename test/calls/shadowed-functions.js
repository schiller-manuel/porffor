// functions held by variables whose names others have too: a block's, an expression's own name, a class's, a builtin's
let failed = 0;
const test = (what, want, run) => {
  let got;
  try { got = String(run()); } catch (e) { got = e.constructor.name; }
  if (got !== want) { failed++; console.log(`${what}: ${got}, not ${want}`); }
};
const take = f => f(3);

const twice = x => x * 2;
function block() {
  let out = [];
  { const twice = x => x + 5; out.push(twice(1), take(twice)); }
  out.push(typeof twice, twice(1), take(twice), [ 1, 2 ].map(twice));
  return out;
}
test('constant of the program', '6,8,function,2,6,2,4', block);
test('constant of the program again', '6,8,function,2,6,2,4', block);

function declared(x) { return x * 3; }
function blockDeclared() {
  let out = [];
  { let declared = x => x + 6; out.push(declared(1), take(declared)); declared = null; }
  { const declared = function (x) { return x + 7; }; out.push(take(declared)); }
  return out.concat(typeof declared, declared(1), take(declared), declared.name);
}
test('declared function', '7,9,10,function,3,9,declared', blockDeclared);

function local() {
  const inner = x => x * 4, out = [];
  { const inner = x => x + 8; out.push(take(inner)); { const inner = x => x + 9; out.push(take(inner)); } out.push(take(inner)); }
  for (const x of [ 1 ]) { const inner = y => y + x; out.push(take(inner)); }
  return out.concat(take(inner), inner(1));
}
test('constant of a function', '11,12,11,4,12,4', local);

// an expression's own name is only known in it
function shared() { return 'shared'; }
const held = function shared(n) { return n ? shared(0) + typeof shared : 'own '; };
test('own name', 'own function,shared,own ,shared,shared', () => [ held(1), shared(), take(() => held(0)), held.name, take(() => shared()) ]);
const early = () => [ later(), typeof later, take(later) ];
const first = function later() { return 'first'; };
function later() { return 'later'; }
test('own name before a declaration', 'later,function,later,first', () => [ early(), first() ]);
{
  const inBlock = function shared() { return 'in block'; };
  test('own name in a block', 'in block,shared', () => [ take(inBlock), take(shared) ]);
}
test('own name after the block', 'shared', () => take(shared));

class Point { constructor() { this.kind = 'point'; } static made = 1; }
function classes() {
  const out = [];
  { const Point = class { constructor() { this.kind = 'inner'; } static made = 2; }; out.push(new Point().kind, Point.made, Point.name); }
  { const Other = class Point { constructor() { this.kind = 'other'; } }; out.push(new Other().kind, Other.name); }
  { const Point = () => 'arrow'; out.push(Point(), take(Point)); }
  return out.concat(new Point().kind, Point.made, Point.name, take(() => Point === Point.prototype.constructor));
}
test('class', 'inner,2,Point,other,Point,arrow,arrow,point,1,Point,true', classes);

// a class with its own static name is registered without one
const readsNames = () => [ typeof Own.name, Own2.name, Own3.name ].join();
const Own = class { static name() { return 'method'; } }, Own2 = class { static get name() { return 'getter'; } };
const Own3 = class { static name = 'field'; };
{
  const Own = class { static name() { return 'inner'; } };
  test('static name in a block', 'inner,function,function', () => [ Own.name(), typeof Own.name, typeof take(() => Own) ]);
}
test('static name', 'method,getter,field,function,getter,field', () => [ Own.name(), Own2.name, Own3.name, readsNames() ]);

const Clock = function Date() { return 'clock'; }, list = function Array() { return 'list'; };
test('builtin', 'clock,number,list,true,3,1,2', () => [ take(Clock), typeof Date.now(), list(), Array.isArray([]), new Array(3).length, Array.from([ 1, 2 ]) ]);
function builtins() {
  const out = [];
  { const parseInt = x => x + 'p', Map = () => 'map'; out.push(parseInt(1), [ 1, 2 ].map(parseInt), Map()); }
  return out.concat(parseInt('12px'), [ '7' ].map(x => parseInt(x)), new Map([ [ 1, 2 ] ]).size, take(parseInt));
}
test('builtin in a block', '1p,1p,2p,map,12,7,1,3', builtins);
if (failed > 0) throw new Error(failed + ' failed');
