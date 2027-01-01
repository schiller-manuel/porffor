// functions declared in loops of sloppy code: visible around the loop too, next to other bindings of the same name
// a script: in Node, run it with vm.runInThisContext
const test = (want, make) => {
  const got = String(make());
  if (got !== want) throw new Error(make.name + ': got ' + got + ', want ' + want);
};

test('0,9,18', function inside() {
  const out = [];
  for (let i = 0; i < 3; i++) {
    out.push(before);
    const x = i * 3;
    function before() { return fact(3) + x; }
    function fact(n) { return n < 2 ? i : n * fact(n - 1); }
  }
  return out.map(f => f());
});
test('5,0,1', function parameter(f = 5) {
  const out = [ f ];
  for (let i = 0; i < 2; i++) {
    function f() { return i; }
    out.push(f());
  }
  return out;
});
test('7,number,undefined,number,function,1', function branches(f = 7) {
  const out = [ f ];
  for (let i = 0; i < 2; i++) {
    if (i) function f() { return i; } else function f() { return -i; }
    out.push(typeof f);
    if (i) function g() { return i; }
    out.push(typeof g);
  }
  return [ ...out, g() ];
});
test('second,second', function twice() {
  const out = [];
  for (let i = 0; i < 2; i++) {
    function f() { return 'first'; }
    function f() { return 'second'; }
    out.push(f());
  }
  return out;
});
test('undefined,1,7,1', function outside() {
  const out = [ typeof f ];
  for (let i = 0; i < 2; i++) {
    function f() { return i; }
    if (i === 0) out.push(f.length + 1);
  }
  out.push(f() + 6, i());
  function i() { return f(); }
  return out;
});
test('function,0,1,1', function kept() {
  const out = [];
  for (let i = 0; i < 2; i++) {
    out.push(i === 0 ? typeof f : f());
    function f() { return i; }
    if (i === 1) out.push(f());
  }
  return [ ...out.slice(0, 1), 0, out[1], out[2] ];
});
test('true,3', function sloppyThis() {
  const out = [];
  for (let i = 0; i < 3; i++) {
    function f() { return this === globalThis ? i : -1; }
    out.push(f);
  }
  return [ out[0] !== out[1], out.map(f => f()).join() === '0,1,2' ? out.length : 'wrong' ];
});

console.log('ok');
