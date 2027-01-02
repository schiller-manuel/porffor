// x++ and x-- before the let of x throw, also where the compiler knows it already
const error = f => {
  try {
    return 'no error, ' + String(f());
  } catch (e) {
    return e.name;
  }
};
const check = (what, f) => {
  const got = error(f);
  if (got !== 'ReferenceError') throw new Error(`${what}: ${got}`);
};

check('own value', () => { let b = b++; return b; });
check('own value in a loop', () => { for (let k = 0; k < 1; k++) { let b = 1 + b--; return b; } });
check('block', () => { { x--; let x = 1; return x; } });
check('comparison', () => { { const r = 5 > x--; let x = 1; return r; } });
check('function', () => { x--; let x = 1; return x; });
check('captured', () => { x--; let x = 1; return () => x; });
check('captured, own value', () => { let x = x++; return () => x; });
check('switch', () => { switch (1) { case 1: x++; return x; case 2: let x = 1; } });
check('callback in place', () => { [ 1 ].forEach(() => { x--; let x = 1; }); });
check('callback in place, own value', () => [ 1, 2 ].map(() => { let b = b++; return b; }));
const early = () => top++;
check('by a function called too early', early);
let top = 1;
early();
if (top !== 2) throw new Error(top);

const later = () => {
  let sum = 0;
  for (let i = 0; i < 3; i++) {
    let x = i;
    x++;
    { let y = x; y--; sum += y; }
    const more = () => x++;
    more();
    sum += x * 10;
  }
  return sum;
};
if (later() !== 93) throw new Error(later());
