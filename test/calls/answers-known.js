// what a function that only looks at the types of its arguments gives, is known when it's called
const n = process.argv.length > 5 ? 2 : 1;
let failed = 0;
const test = (name, want, fn) => {
  let got;
  try { got = String(fn()); } catch (e) { got = e.constructor.name; }
  if (got !== want) { failed++; console.log(`${name}: got ${got}, want ${want}`); }
};
const isFunction = v => typeof v === 'function', isObject = v => v !== null && typeof v === 'object';

test('it goes on with another function', '1,3,5 12,23,34', () => {
  function map(list, project, done) {
    if (isFunction(done)) return map(list, (x, i) => done(project(x, i), i));
    const r = [];
    for (let i = 0; i < list.length; i++) r.push(project(list[i], i));
    return r;
  }
  return map([ 1, 2, 3 ], (x, i) => x * n + i).join() + ' ' + map([ 1, 2, 3 ], x => x, (y, i) => (y * 10 + i + 2)).join();
});
test('as a value', 'false,true,true,false false true', () => {
  const f = isFunction(n), g = isFunction(isObject);
  return [ f, g, !f, isObject(null) ] + ' ' + isObject('a' + n) + ' ' + isObject([ n ]);
});
test('of one variable at a time', 'other function object other', () => {
  const f = x => isFunction(x) ? 'function' : isObject(x) ? 'object' : 'other';
  return [ f(n), f(f), f({ n }), f(null) ].join(' ');
});
test('nothing given', 'false true', () => {
  const missing = x => x === undefined, given = x => !missing(x);
  return given() + ' ' + given(n);
});
test('a parameter that is set', 'true false', () => {
  const f = x => { x = x ?? 'a'; return typeof x === 'string'; };
  return f(null) + ' ' + f(n);
});
test('a type told by another function', 'text 2,list 1,3', () => {
  const isText = x => typeof x === 'string', isList = x => !isText(x) && Array.isArray(x);
  const f = x => isList(x) ? 'list ' + x.length : isText(x) ? 'text ' + x.length : x + 2;
  return [ f('a' + n), f([ n ]), f(n) ];
});
test('it does more than look', 'false 3', () => {
  let asked = 0;
  const isFunc = v => { asked++; return typeof v === 'function'; };
  const r = isFunc(n);
  if (isFunc(null) || isFunc('a' + n)) return 'wrong';
  return r + ' ' + asked;
});
test('called through others', 'false true,1 2', () => {
  const ask = (f, v) => f(v), l = [ n, isObject ];
  return [ l.map(v => ask(isFunction, v)).join(' '), l.map(v => isFunction.call(null, v) ? 2 : 1).join(' ') ];
});
process.exit(failed ? 1 : 0);
