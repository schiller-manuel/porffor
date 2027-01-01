const check = (got, want, what) => { if (got !== want) throw new Error(what + ': got ' + String(got) + ', want ' + String(want)); };

// own, inherited and absent keys, objects of many shapes at one site
{
  const has = o => 'x' in o;
  const objects = [
    [ { x: 1 }, true ], [ { y: 1 }, false ], [ { y: 1, x: undefined }, true ], [ {}, false ],
    [ Object.create({ x: 1 }), true ], [ Object.create({ y: 1 }), false ], [ Object.create(null), false ],
    [ { a: 1, b: 2, x: 3 }, true ], [ { a: 1, b: 2, c: 3 }, false ], [ { get x() { throw new Error('getter called'); } }, true ],
    [ { set x(v) {} }, true ], [ Object.create({ get x() { throw new Error('getter called'); } }), true ],
    [ Object.freeze({ x: 1 }), true ], [ Object.freeze({ z: 1 }), false ], [ [], false ], [ Object.assign([], { x: 1 }), true ],
    [ () => {}, false ], [ Object.assign(() => {}, { x: 1 }), true ], [ new Map(), false ], [ new Date(), false ], [ new String('x'), false ]
  ];
  for (let i = 0; i < 40; i++) for (let j = 0; j < objects.length; j++) check(has(objects[j][0]), objects[j][1], 'object ' + j + ' round ' + i);
}

// a slot is shared with the reads and writes of the key in the function
{
  const both = o => ('x' in o ? o.x : 'none') + '/' + ('x' in o);
  const write = o => { const before = 'x' in o; o.x = 5; return before + '/' + ('x' in o) + '/' + o.x; };
  class P { get x() { return 'getter'; } set x(v) {} }
  for (let i = 0; i < 40; i++) {
    check(both({ x: i }), i + '/true', 'own');
    check(both({ y: i }), 'none/false', 'absent');
    check(both(Object.create({ x: 'proto' })), 'proto/true', 'inherited');
    check(both(new P()), 'getter/true', 'getter');
    check(both({ x: undefined }), 'undefined/true', 'undefined value');
    check(write({}), 'false/true/5', 'added');
    check(write({ x: 1 }), 'true/true/5', 'written');
    check(write(new P()), 'true/true/getter', 'setter');
  }
}

// keys that come and go
{
  const has = o => 'k' in o;
  const proto = {}, o = Object.create(proto), own = { k: 1, l: 2 };
  for (let i = 0; i < 20; i++) {
    check(has(o), false, 'before');
    proto.k = 1;
    check(has(o), true, 'added to the prototype');
    delete proto.k;
    check(has(o), false, 'deleted from the prototype');
    Object.prototype.k = 1;
    check(has(o), true, 'added to Object.prototype');
    check(has({}), true, 'plain object');
    delete Object.prototype.k;
    check(has({}), false, 'plain object after');
  }
  check(has(own), true, 'own');
  delete own.k;
  check(has(own), false, 'own deleted');
  own.k = 1;
  check(has(own), true, 'own again');

  const child = Object.create({ k: 1 });
  for (let i = 0; i < 5; i++) check(has(child), true, 'first prototype');
  Object.setPrototypeOf(child, { j: 1 });
  check(has(child), false, 'other prototype');
}

// functions, with their hidden properties, and classes
{
  function F() {}
  class A { static s = 1; }
  class B extends A {}
  for (let i = 0; i < 20; i++) {
    check('prototype' in F, true, 'prototype');
    check('name' in F, true, 'name');
    check('call' in F, true, 'call');
    check('nope' in F, false, 'absent in a function');
    check('prototype' in (() => {}), false, 'prototype of an arrow');
    check('s' in A, true, 'static');
    check('s' in B, true, 'inherited static');
    check('t' in B, false, 'absent static');
  }
}

// keys that are indexes or special
{
  const s = new String('ab');
  for (let i = 0; i < 20; i++) {
    check('0' in [ 1 ], true, 'array index');
    check('1' in [ 1 ], false, 'array index past the end');
    check('length' in [], true, 'length');
    check('push' in [], true, 'push');
    check('0' in s, true, 'string index');
    check('length' in s, true, 'string length');
    check('0' in { 0: 1 }, true, 'index of an object');
    check('__proto__' in {}, true, '__proto__');
    check('' in {}, false, 'empty key');
    check('' in { '': 1 }, true, 'own empty key');
    check('é' in { 'é': 1 }, true, 'not ascii');
    check('日本' in { '日本': 1 }, true, 'wide');
    check('日本' in {}, false, 'wide, absent');
  }
}

// the object is evaluated once and after the key, also in conditions
{
  let calls = 0;
  const get = o => { calls++; return o; };
  const count = o => { let n = 0; for (let i = 0; i < 10; i++) if ('a' in get(o)) n++; else n--; return n; };
  check(count({ a: 1 }), 10, 'counted');
  check(count({}), -10, 'counted absent');
  check(calls, 20, 'evaluated once');
  const and = o => 'a' in o && !('b' in o) || 'c' in o;
  for (let i = 0; i < 10; i++) {
    check(and({ a: 1 }), true, 'a');
    check(and({ a: 1, b: 1 }), false, 'a and b');
    check(and({ b: 1, c: 1 }), true, 'b and c');
    check(and({}), false, 'none');
  }
}
