// array methods with the callback written in the call run it in place: nothing may tell
const failed = [];
const same = (name, got, want) => {
  const a = JSON.stringify(got), b = JSON.stringify(want);
  if (a !== b) failed.push(`${name}: ${a} instead of ${b}`);
};
const throws = (name, fn, type, message) => {
  try { fn(); } catch (e) {
    if (!(e instanceof type) || (message !== undefined && e.message !== message)) failed.push(`${name}: ${e}`);
    return;
  }
  failed.push(`${name}: nothing thrown`);
};

const numbers = [ 1, 2, 3, 4, 5 ];
const mixed = [ 1, 'b', null, undefined, { v: 5 }, [ 6 ], true, 1.5, 10n ];
const holes = [ 1, , 3, , undefined ];

// what each gives
{
  let sum = 0;
  const none = numbers.forEach(x => { sum += x; });
  same('forEach', [ none === undefined, sum ], [ true, 15 ]);
  same('map', numbers.map(x => x * 2), [ 2, 4, 6, 8, 10 ]);
  same('filter', numbers.filter(x => x % 2), [ 1, 3, 5 ]);
  same('reduce', numbers.reduce((a, b) => a + b), 15);
  same('reduce from', numbers.reduce((a, b) => a + b, 'n'), 'n12345');
  same('some', [ numbers.some(x => x > 4), numbers.some(x => x > 5) ], [ true, false ]);
  same('every', [ numbers.every(x => x > 0), numbers.every(x => x > 1) ], [ true, false ]);
  same('find', [ numbers.find(x => x > 2), numbers.find(x => x > 5) === undefined ], [ 3, true ]);
  same('findIndex', [ numbers.findIndex(x => x > 2), numbers.findIndex(x => x > 5) ], [ 2, -1 ]);
  same('results of any type', mixed.map(x => typeof x), [ 'number', 'string', 'object', 'undefined', 'object', 'object', 'boolean', 'number', 'bigint' ]);
  same('elements', mixed.filter(x => typeof x === 'object'), [ null, { v: 5 }, [ 6 ] ]);
  same('truthiness', mixed.filter(x => x).length, 7);
  same('some with values', [ mixed.some(x => x && x.v), [ 0, '', null ].some(x => x) ], [ true, false ]);
  same('every with values', [ mixed.every(x => x), [ 1, 'a', {} ].every(x => x) ], [ false, true ]);
}

// empty lists
{
  const empty = [];
  same('empty', [ empty.map(x => x), empty.filter(x => x), empty.some(x => true), empty.every(x => false), empty.find(x => true) === undefined, empty.findIndex(x => true), empty.reduce((a, b) => 1, 7) ],
    [ [], [], false, true, true, -1, 7 ]);
  throws('reduce of nothing', () => { const list = []; return list.reduce((a, b) => a); }, TypeError, 'Reduce of empty array with no initial value');
  throws('reduce of holes', () => { const list = [ , , ]; return list.reduce((a, b) => a); }, TypeError, 'Reduce of empty array with no initial value');
}

// holes are no elements, but find and findIndex see them
{
  const seen = [];
  holes.forEach((x, i) => { seen.push(i); });
  same('holes forEach', seen, [ 0, 2, 4 ]);
  const mapped = holes.map((x, i) => i);
  same('holes map', [ mapped.length, 1 in mapped, 3 in mapped, 4 in mapped, mapped[2] ], [ 5, false, false, true, 2 ]);
  same('holes filter', holes.filter(x => true).length, 3);
  same('holes some', holes.some(x => x === undefined), true);
  same('only holes some', [ , , ].some(x => true), false);
  same('only holes every', [ , , ].every(x => false), true);
  same('holes find', [ holes.findIndex(x => x === undefined), holes.find(x => x === undefined) === undefined ], [ 1, true ]);
  same('holes reduce', holes.reduce((a, x, i) => a + i, ''), '024');
  const later = [ , , 5, , 6 ];
  same('reduce starts with the first element', later.reduce((a, x, i) => a + x * i), 5 + 6 * 4);
  const long = [ 1 ];
  long.length = 4;
  same('length only', [ long.map(x => x).length, long.filter(x => true).length ], [ 4, 1 ]);
}

// elements of the prototype
{
  const list = [ 1, , 3 ];
  Array.prototype[1] = 'p';
  const got = [ list.map(x => x), list.filter(x => true), list.reduce((a, x) => a + x, '') ];
  delete Array.prototype[1];
  same('inherited elements', got, [ [ 1, 'p', 3 ], [ 1, 'p', 3 ], '1p3' ]);
}

// the list changes while it runs
{
  const list = [ 1, 2, 3 ], seen = [];
  list.forEach((x, i) => { seen.push(x); if (i < 5) list.push(x * 10); });
  same('elements added', [ seen, list ], [ [ 1, 2, 3 ], [ 1, 2, 3, 10, 20, 30 ] ]);
  const cut = [ 1, 2, 3, 4 ];
  same('elements removed', [ cut.map(x => { cut.pop(); return x; }), cut ], [ [ 1, 2, null, null ], [ 1, 2 ] ]);
  const written = [ 1, 2, 3 ];
  same('elements written', written.map((x, i) => { written[i + 1] = x + 10; return x; }), [ 1, 11, 21 ]);
  const gone = [ 1, 2, 3 ];
  same('elements deleted', gone.filter((x, i) => { delete gone[1]; return true; }), [ 1, 3 ]);
  const emptied = [ 1, 2, 3 ];
  let count = 0;
  emptied.forEach(() => { emptied.length = 0; count++; });
  same('emptied', count, 1);
  let changing = [ 1, 2, 3 ];
  const first = changing;
  let total = 0;
  changing.forEach(x => { changing = [ 9, 9, 9 ]; total += x; });
  same('another list in the variable', [ total, first.length ], [ 6, 3 ]);
}

// where a callback returns from
{
  const kinds = numbers.map(x => {
    if (x === 1) return 'one';
    for (const y of [ 2, 3 ]) if (x === y) return 'two or three';
    switch (x) {
      case 4: return 'four';
      default: { while (true) { if (x) return 'more'; } }
    }
  });
  same('returns', kinds, [ 'one', 'two or three', 'two or three', 'four', 'more' ]);
  same('no value', numbers.map(x => { if (x > 3) return x; }), [ null, null, null, 4, 5 ]);
  same('empty return', numbers.map(x => { if (x > 3) return x; return; }), [ null, null, null, 4, 5 ]);
  same('no return', numbers.map(x => { x + 1; }), [ null, null, null, null, null ]);
  same('empty body', [ numbers.map(() => {}), numbers.filter(() => {}), numbers.some(() => {}), numbers.every(() => {}), numbers.find(() => {}) === undefined, numbers.findIndex(() => {}) ],
    [ [ null, null, null, null, null ], [], false, false, true, -1 ]);
  same('filter without a value', numbers.filter(x => { if (x > 3) return true; }), [ 4, 5 ]);
  same('every without a value', numbers.every(x => { if (x < 6) return true; }), true);
  same('every ends', numbers.every(x => { if (x < 3) return true; }), false);
  same('reduce without a value', numbers.reduce((a, x) => { if (x < 5) return x; }, 0) === undefined, true);
  same('reduce loses its value', numbers.reduce((a, x) => { if (x !== 3) return (a ?? 100) + x; }, 0), 109);
  let ended = 0;
  numbers.forEach(x => { if (x > 2) return; ended++; });
  same('forEach returns', ended, 2);
  let runs = 0;
  numbers.some(x => { runs++; return x === 2; });
  numbers.every(x => { runs++; return x !== 2; });
  numbers.find(x => { runs++; return x === 2; });
  numbers.findIndex(x => { runs++; return x === 2; });
  same('stops', runs, 8);
  const inner = numbers.map(x => { outer: for (let i = 0; ; i++) for (let j = 0; j < 3; j++) { if (j === 1) continue outer; if (i === x) break outer; if (i > 90) return -1; } return x; });
  same('labels', inner, numbers);
  const tried = numbers.map(x => { try { if (x === 2) throw x; return x; } catch (e) { return -e; } });
  same('returns in try', tried, [ 1, -2, 3, 4, 5 ]);
  const log = [];
  const finals = numbers.map(x => { try { if (x === 2) throw x; if (x > 3) return x; } catch (e) { return -e; } finally { log.push(x); if (x === 5) return 'five'; } return 0; });
  same('returns through finally', [ finals, log ], [ [ 0, -2, 0, 4, 'five' ], numbers ]);
  let through = '';
  numbers.forEach(x => { try { if (x > 3) return; through += x; } finally { through += '.'; } through += ','; });
  same('forEach through finally', through, '1.,2.,3.,..');
}

// exceptions
{
  let at = 0;
  try { numbers.forEach(x => { at = x; if (x === 3) throw new Error('three'); }); } catch (e) { same('thrown', [ e.message, at ], [ 'three', 3 ]); }
  const f = () => { let done = 0; try { numbers.map(x => { done = x; if (x === 4) null.x; return x; }); } catch { return done; } };
  same('caught around it', f(), 4);
}

// parameters
{
  same('index and list', numbers.map((x, i, list) => [ i, list === numbers, list.length ]), [ [ 0, true, 5 ], [ 1, true, 5 ], [ 2, true, 5 ], [ 3, true, 5 ], [ 4, true, 5 ] ]);
  same('reduce index and list', numbers.reduce((a, x, i, list) => a + i * list.length, 0), 50);
  same('patterns', [ { a: 1, b: [ 2, 3 ] }, { a: 4, b: [ 5 ] } ].map(({ a, b: [ c, d = 9 ], ...rest }) => [ a, c, d, Object.keys(rest).length ]), [ [ 1, 2, 3, 0 ], [ 4, 5, 9, 0 ] ]);
  same('pairs', Object.entries({ x: 1, y: 2 }).map(([ k, v ]) => k + v), [ 'x1', 'y2' ]);
  same('pattern of the total', numbers.reduce(({ sum, n }, x) => ({ sum: sum + x, n: n + 1 }), { sum: 0, n: 0 }), { sum: 15, n: 5 });
  same('parameters written', numbers.map((x, i) => { x += i; i = 0; return x + i; }), [ 1, 3, 5, 7, 9 ]);
  same('written in filter', numbers.filter(x => { x -= 3; return x > 0; }), [ 4, 5 ]);
  same('written in find', numbers.find(x => { x -= 3; return x > 0; }), 4);
  same('total written', numbers.reduce((a, x) => { a += x; return a; }, 0), 15);
  same('unused parameters', [ numbers.map(() => 1).length, numbers.map((_, i) => i) ], [ 5, [ 0, 1, 2, 3, 4 ] ]);
  same('this', numbers.map(function (x) { return this.k * x; }, { k: 3 }), [ 3, 6, 9, 12, 15 ]);
  same('arguments', numbers.map(function () { return arguments.length; }), [ 3, 3, 3, 3, 3 ]);
  same('defaults', [ undefined, 2 ].map((x = 5) => x), [ 5, 2 ]);
  same('rest', numbers.slice(0, 2).map((...all) => all.length), [ 3, 3 ]);
  same('own name', [ 3, 4 ].map(function f(n) { return n < 2 ? 1 : n * f(n - 1); }), [ 6, 24 ]);
  const order = [];
  const at = x => { order.push(x); return x; };
  (at('list'), numbers).map(x => x, at('thisArg'));
  numbers.reduce((a, b) => a, at('start'));
  same('order', order, [ 'list', 'thisArg', 'start' ]);
}

// names
{
  const x = 'outer', i = 'index';
  same('shadowed', [ numbers.map(x => x + 1), x, i ], [ [ 2, 3, 4, 5, 6 ], 'outer', 'index' ]);
  const list = [ 1, 2 ];
  same('named like the list', list.map(list => list + 1), [ 2, 3 ]);
  const acc = 10;
  same('named like the start', list.reduce((acc, x) => acc + x, acc), 13);
  same('named like the start, swapped', list.reduce((x, acc) => acc + x, acc), 13);
  same('in one another', list.map(x => list.map(y => numbers.reduce((x, z) => x + z * y, x))), [ [ 16, 31 ], [ 17, 32 ] ]);
  same('same names in one another', list.map(x => [ 5, 6 ].map(x => x)[0] + x), [ 6, 7 ]);
  same('Math in it', [ 1.5, 2.5 ].map(x => Math.floor(x)), [ 1, 2 ]);
  same('undefined as a name', [ 1 ].map(undefined => undefined), [ 1 ]);
}

// variables
{
  same('var', numbers.map(x => { var y = x * 2; if (y > 4) { var z = y; } return z; }), [ null, null, 6, 8, 10 ]);
  same('var starts anew', numbers.map(x => { var n; if (x === 1) n = 7; return n === undefined; }), [ false, true, true, true, true ]);
  same('var used before', numbers.map(x => { const was = v; var v = x; return was === undefined && v === x; }), [ true, true, true, true, true ]);
  same('var like the parameter', numbers.map(x => { var x; return x; }), numbers);
  same('var like the parameter with a value', numbers.map(x => { var x = x + 1; return x; }), [ 2, 3, 4, 5, 6 ]);
  same('var in loops', numbers.map(x => { var t = 0; for (var i = 0; i < x; i++) { var u = i; t += u; } for (var k in { a: 1 }) t += k; for (var o of [ 1 ]) t += o; return t + i + u; }).join(), '0a1' + '10,1a1' + '21,3a1' + '32,6a1' + '43,10a1' + '54');
  same('let', numbers.map(x => { let y = x; { let y = 1; y++; } return y; }), numbers);
  same('var twice', numbers.map(x => { var a = 1; var a = a + x; return a; }), [ 2, 3, 4, 5, 6 ]);
  same('no value yet', (() => { try { [ 1 ].map(x => late); let late = 1; } catch (e) { return e instanceof ReferenceError; } })(), true);
  same('not run, no error', (() => { [].map(x => late); let late = 1; return late; })(), 1);
}

// functions in callbacks have their own values
{
  const get = numbers.map((x, i) => () => x * 10 + i);
  same('closures', get.map(f => f()), [ 10, 21, 32, 43, 54 ]);
  const counters = [ 1, 2 ].map(x => { let n = x; return { up: () => ++n, get: () => n }; });
  counters[0].up(); counters[0].up(); counters[1].up();
  same('closures over let', counters.map(c => c.get()), [ 3, 3 ]);
  const vars = [ 1, 2 ].map(x => { var n = x; return () => n; });
  same('closures over var', vars.map(f => f()), [ 1, 2 ]);
  const totals = [];
  numbers.reduce((a, x) => { totals.push(() => a); return a + x; }, 0);
  same('closures over the total', totals.map(f => f()), [ 0, 1, 3, 6, 10 ]);
  let shared = 0;
  const adders = numbers.map(x => () => { shared += x; });
  adders.forEach(f => f());
  same('closures over a variable outside', shared, 15);
  same('closures before the variable', numbers.map(x => { const get = () => y + z; const y = x * 2; let z = 1; return get; }).map(f => f()), [ 3, 5, 7, 9, 11 ]);
  same('closures before the variable, deeper', [ 1, 2 ].map(x => { if (x) { const get = [ 1 ].map(z => () => y + z)[0]; const y = x * 2; return get; } }).map(f => f()), [ 3, 5 ]);
  same('recursion', [ 3, 4 ].map(x => { const down = n => n < 1 ? 0 : n + down(n - 1); return down(x); }), [ 6, 10 ]);
  const nested = [ 1, 2 ].map(x => [ 3, 4 ].map(y => () => x * y));
  same('closures of both', nested.map(l => l.map(f => f())), [ [ 3, 4 ], [ 6, 8 ] ]);
}

// used as values
{
  let t = 1;
  same('operands', t + numbers.reduce((a, x) => { t++; return a + x; }, 0) + t, 1 + 15 + 6);
  t = 1;
  same('arguments', ((a, b, c) => [ a, b, c ])(t, numbers.map(x => t++), t), [ 1, [ 1, 2, 3, 4, 5 ], 6 ]);
  t = 1;
  same('in a list', [ t, numbers.map(x => t++).length, t ], [ 1, 5, 6 ]);
  t = 1;
  same('in an object', { a: t, b: numbers.findIndex(x => ++t > 3), c: t }, { a: 1, b: 2, c: 4 });
  t = 1;
  same('in a template', `${t}${numbers.map(x => t++)}${t}`, '11,2,3,4,56');
  same('in conditions', numbers.some(x => x > 4) ? numbers.every(x => x) && 'yes' : 'no', 'yes');
  same('not run', [ false && numbers.map(x => t = 99), true || numbers.map(x => t = 99), t ], [ false, true, 6 ]);
  same('in a loop', (() => { let n = 0; while (numbers.some(x => x > n)) n++; do { n++; } while (numbers.find(x => x === n - 1)); for (let i = numbers.reduce((a, b) => a + b); i > 13; i -= numbers.filter(x => x > 4).length) n++; return n; })(), 9);
  const o = { n: 0 };
  o.n += numbers.reduce((a, x) => { o.n = 100; return a + x; }, 0);
  same('compound assignment', o.n, 15);
  same('parameter names again inside', [
    numbers.filter(x => { for (const x of [ 0, 1 ]) if (x) return true; }), numbers.find(x => { if (x > 1) { const x = 5; return x > 4; } }),
    numbers.filter(x => { try { throw 0; } catch (x) { return !x; } }), numbers.findIndex((x, i) => { for (let i = 8; i < 9; i++) return x > 2; }),
    numbers.reduce((a, x) => { for (const a in { k: 1 }) return a + x; }), numbers.reduce((a, x) => { { let a = x * 2; if (x > 4) return a; } return a + x; }, 0),
    numbers.map((x, i) => { { const i = 7; return x * i; } })
  ], [ numbers, 2, numbers, 2, 'k5', 10, [ 7, 14, 21, 28, 35 ] ]);
  same('typeof', [ typeof numbers.findIndex(x => x > 9), typeof numbers.find(x => x > 9), typeof numbers.some(x => x), typeof numbers.reduce((a, x) => a + x), typeof numbers.map(x => x), typeof numbers.forEach(x => x) ],
    [ 'number', 'undefined', 'boolean', 'number', 'object', 'undefined' ]);
  same('compared', [ numbers.findIndex(x => x > 9) === -1, numbers.find(x => x > 9) == null, numbers.reduce((a, x) => a + x, '') === '12345', !numbers.some(x => x > 9), -numbers.findIndex(x => x > 2) ], [ true, true, true, true, -2 ]);
  let k = 0;
  const target = [ 0, 0, 0 ];
  target[k] = numbers.map(x => k = 2).length;
  same('key first', target, [ 5, 0, 0 ]);
  same('chain', numbers.map(x => x + 1).filter(x => x % 2).map(x => x * x).reduce((a, x) => a + x, 0), 9 + 25);
  same('chain on', numbers.map(x => x + 1).join('-'), '2-3-4-5-6');
  same('new result', (() => { const a = numbers.map(x => x); a.push(1); return [ a.length, numbers.length ]; })(), [ 6, 5 ]);
  const switched = x => { switch (numbers.findIndex(y => y === x)) { case 0: return 'first'; case -1: return 'none'; } return 'other'; };
  same('switch', [ switched(1), switched(9), switched(3) ], [ 'first', 'none', 'other' ]);
}

// functions around it
{
  const thrower = to => { let last = 0; numbers.forEach((x, i) => { last = i; if (i === to) throw i; }); return last; };
  same('index thrown', [ 2, 7 ].map(to => { try { return thrower(to); } catch (e) { return [ e ]; } }), [ [ 2 ], 4 ]);
  same('in a generator', [ ...(function* () { yield numbers.map(x => x + 1); yield* numbers.filter(x => x > 3); return 1; })() ], [ [ 2, 3, 4, 5, 6 ], 4, 5 ]);
  const waits = async () => { const a = numbers.map(x => x * 2); await null; const b = a.filter(x => x > 4); await null; let n = 0; b.forEach(x => { n += x; }); return n; };
  waits().then(n => { if (n !== 24) { console.log('in an async function: ' + n); process.exit(1); } });
  function byParam(list) { const own = [ ...list ]; return own.map(x => x + arguments.length); }
  same('arguments of the function around', byParam(numbers, 1, 2), [ 4, 5, 6, 7, 8 ]);
  const object = { k: 2, run() { const l = [ 1, 2 ]; return l.map(x => x * this.k); } };
  same('this of the function around', object.run(), [ 2, 4 ]);
  class A { constructor() { this.k = 4; } times() { return [ 1, 2 ].map(x => super.toString !== undefined && x * this.k); } list = [ 1, 2 ].map(x => x + 1); static all = [ 1, 2 ].map(x => x + 2); }
  same('classes', [ new A().times(), new A().list, A.all ], [ [ 4, 8 ], [ 2, 3 ], [ 3, 4 ] ]);
  class B extends A { constructor() { const l = [ 1 ]; l.forEach(x => super()); this.z = [ 1, 2 ].map(x => new.target === B); } }
  same('derived class', new B().z, [ true, true ]);
  const withDefault = (list = [ 1, 2 ].map(x => x * 3)) => list;
  same('default of a parameter', withDefault(), [ 3, 6 ]);
  function* gen() { const l = [ 1, 2 ]; let n = 0; l.forEach(x => { n += x; }); yield n; yield l.map(x => x + n); yield* l.map(x => x * n); return n; }
  same('generator', [ ...gen() ], [ 3, [ 4, 5 ], 3, 6 ]);
  const recurse = n => n === 0 ? [ 0 ] : [ n, n - 1 ].map(x => x === n ? n : recurse(x).length);
  same('recursion', recurse(3), [ 3, 2 ]);
}

if (failed.length > 0) {
  console.log(failed.join('\n'));
  process.exit(1);
}
