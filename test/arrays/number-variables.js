// variables that only ever hold numbers are kept as such, where nothing can read them before a write
const check = (name, got, want) => {
  if (!Object.is(got, want)) throw new Error(`${name}: got ${String(got)}, want ${String(want)}`);
};

// writes that may not have run
const ifVar = c => { if (c) { var a = 1; } return a; };
check('if', `${ifVar(true)} ${ifVar(false)}`, '1 undefined');

const whileVar = n => { while (n-- > 0) { var a = n | 0; } return a; };
check('while', `${whileVar(2)} ${whileVar(0)}`, '0 undefined');

const forVar = n => { for (var i = 0; i < n; i++) { if (i === 2) continue; var last = i; } return `${i} ${last}`; };
check('for', `${forVar(4)} ${forVar(0)}`, '4 3 0 undefined');

const doVar = c => { do { if (c) break; var a = 5; } while (false); return a; };
check('do while', `${doVar(false)} ${doVar(true)}`, '5 undefined');

const tryVar = c => { try { if (c) throw 1; var a = 5; } catch {} return a; };
check('try', `${tryVar(false)} ${tryVar(true)}`, '5 undefined');

const labelVar = c => { out: { if (c) break out; var a = 1; } return a; };
check('label', `${labelVar(false)} ${labelVar(true)}`, '1 undefined');

const switchVar = s => { switch (s) { case 0: var a = 1; case 1: return a; default: a = 7; } return a; };
check('switch', `${switchVar(0)} ${switchVar(1)} ${switchVar(2)}`, '1 undefined 7');

const ofLet = list => { let a; for (const x of list) a = 1; return a; };
check('for of', `${ofLet([ 0 ])} ${ofLet([])}`, '1 undefined');

const inLet = o => { let a, k; for (k in o) a = 2; return `${a} ${k}`; };
check('for in', `${inLet({ x: 1 })}, ${inLet({})}`, '2 x, undefined undefined');

const andLet = c => { let a; c && (a = 4); return a; };
check('&&', `${andLet(1)} ${andLet(0)}`, '4 undefined');

const assignLet = x => { let a; x ||= (a = 9); return a; };
check('||=', `${assignLet(0)} ${assignLet(1)}`, '9 undefined');

const chainVar = o => { let a; o?.f(a = 3); return a; };
check('?.', `${chainVar({ f() {} })} ${chainVar(null)}`, '3 undefined');

const defaultLet = x => { let a; const { y = (a = 2) } = x; return a; };
check('default', `${defaultLet({})} ${defaultLet({ y: 1 })}`, '2 undefined');

const before = () => { let a; const b = a; a = 1; return `${b} ${a}`; };
check('read first', before(), 'undefined 1');

const hoisted = () => { const kind = typeof a; var a = 5; return kind + a; };
check('hoisted', hoisted(), 'undefined5');

const fields = () => { let a, b; class C { static s = (a = 5); i = (b = 9); } return `${a} ${b}`; };
check('class fields', fields(), '5 undefined');

// each round of a loop has its own
const fresh = n => {
  let out = '';
  for (let i = 0; i < n; i++) { let a; if (i & 1) a = i; out += a + ','; }
  return out;
};
check('fresh in a loop', fresh(4), 'undefined,1,undefined,3,');

// read by another function
const captured = c => { let a; const get = () => a; if (c) a = 5; return get(); };
check('captured', `${captured(true)} ${captured(false)}`, '5 undefined');

function* yielded() { let a; a = yield 1; let b = 5; b += a; yield b; }
const it = yielded();
it.next();
check('yield', it.next('x').value, '5x');

// written on every path
const both = c => { let a; if (c) a = 1; else a = 2.5; return a + 1; };
check('if else', `${both(true)} ${both(false)}`, '2 3.5');

const chained = x => { let a, b; a = b = x * 2; b++; return a + b; };
check('chained', chained(2.5), 11);

const inTest = s => { let c, n = 0; while ((c = s.charCodeAt(n++)) > 32); return `${c} ${n}`; };
check('loop test', `${inTest('ab c')}, ${inTest('abc')}`, '32 3, NaN 4');

const finallyVar = () => { var a; try { a = 1; throw 0; } catch { a++; } finally { a += 10; } return a; };
check('finally', finallyVar(), 12);

const counted = n => { let hi, lo = 0; for (hi = n; lo < hi; hi--) lo++; return `${hi} ${lo}`; };
check('for init', counted(9), '4 5');
