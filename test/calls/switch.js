// switch over constants: numbers through a table, strings by their length and one character, in any mix with other cases
const eq = (a, b, what) => { if (!Object.is(a, b)) throw new Error(`${what}: ${String(a)} instead of ${String(b)}`); };
const any = [ x => x, x => x ][Date.now() > 0 ? 0 : 1];
const each = (f, values, what) => {
  let i = 0;
  for (const [ value, result ] of values) eq(f(any(value)), result, `${what} ${i++}`);
};
const wide = text => (text + '\u2014').slice(0, -1);

const dense = x => {
  switch (x) {
    case 0: return 'zero';
    case 1: return 'one';
    case 2: return 'two';
    case 3: case 4: return 'some';
    case 5: return 'five';
    case -1: return 'minus one';
    case 7: return 'seven';
    default: return 'other';
  }
};
each(dense, [ [ 0, 'zero' ], [ -0, 'zero' ], [ 1, 'one' ], [ 2, 'two' ], [ 3, 'some' ], [ 4, 'some' ], [ 5, 'five' ], [ 6, 'other' ], [ 7, 'seven' ], [ -1, 'minus one' ], [ -2, 'other' ],
  [ 1.5, 'other' ], [ NaN, 'other' ], [ Infinity, 'other' ], [ -Infinity, 'other' ], [ 4294967296, 'other' ], [ 4294967297, 'other' ], [ 2 ** 53, 'other' ], [ '1', 'other' ], [ true, 'other' ],
  [ null, 'other' ], [ undefined, 'other' ], [ 1n, 'other' ], [ [ 1 ], 'other' ], [ { valueOf: () => 1 }, 'other' ], [ Symbol('1'), 'other' ], [ () => 1, 'other' ] ], 'dense');

const sparse = x => {
  switch (x) {
    case 1e9: return 1;
    case 2147483647: return 2;
    case 2147483648: return 3;
    case -2147483648: return 4;
    case -2147483649: return 5;
    case 4294967295: return 6;
    case 0.5: return 7;
    case -1.25: return 8;
    case 1e300: return 9;
    case 1 << 4: return 10;
    case 65: return 11;
  }
  return 0;
};
each(sparse, [ [ 1e9, 1 ], [ 2147483647, 2 ], [ 2147483648, 3 ], [ -2147483648, 4 ], [ -2147483649, 5 ], [ 4294967295, 6 ], [ 0.5, 7 ], [ -1.25, 8 ], [ 1e300, 9 ], [ 16, 10 ], [ 65, 11 ],
  [ -1, 0 ], [ NaN, 0 ], [ 0, 0 ], [ Infinity, 0 ], [ -Infinity, 0 ], [ 2147483646, 0 ], [ 2147483649, 0 ] ], 'sparse');

const names = x => {
  switch (x) {
    case 'a': return 1;
    case 'b': return 2;
    case '': return 3;
    case 'red': return 4;
    case 'rod': return 5;
    case 'green': return 6;
    case 'blue': return 7;
    case 'constructor': return 8;
    case 'constructer': return 9;
    case 'a text with more than thirty-two characters': return 10;
    case 'a text with more than thirty-two characterz': return 11;
    case '\u00e9': return 12;
    case '\u2014': return 13;
    case 'caf\u00e9': return 14;
    case 'tr\u2014s': return 15;
    case 'red': return 16;
    default: return 0;
  }
};
each(names, [ [ 'a', 1 ], [ 'b', 2 ], [ 'c', 0 ], [ '', 3 ], [ 'red', 4 ], [ 'rod', 5 ], [ 'rid', 0 ], [ 'rad', 0 ], [ 'reb', 0 ], [ 'green', 6 ], [ 'blue', 7 ], [ 'blur', 0 ], [ 'constructor', 8 ], [ 'constructer', 9 ],
  [ 'constructar', 0 ], [ 'a text with more than thirty-two characters', 10 ], [ 'a text with more than thirty-two characterz', 11 ], [ 'a text with more than thirty_two characterz', 0 ],
  [ '\u00e9', 12 ], [ '\u2014', 13 ], [ 'caf\u00e9', 14 ], [ 'tr\u2014s', 15 ], [ 'tr\u2013s', 0 ], [ wide('red'), 4 ], [ wide('rod'), 5 ], [ wide('rid'), 0 ], [ wide(''), 3 ], [ wide('a'), 1 ],
  [ wide('caf\u00e9'), 14 ], [ wide('a text with more than thirty-two characters'), 10 ], [ 'r' + any('ed'), 4 ], [ 'xconstructorx'.slice(1, -1), 8 ], [ new String('red'), 0 ],
  [ [ 'red' ], 0 ], [ 0, 0 ], [ null, 0 ], [ undefined, 0 ], [ false, 0 ], [ { toString: () => 'red' }, 0 ], [ Symbol('red'), 0 ] ], 'names');

// the first of two that are the same, whatever is between them
const mixed = x => {
  let out = '';
  switch (x) {
    case 1: out += 'n1 ';
    case 'one': out += 's1 '; break;
    default: out += 'default ';
    case null: out += 'null '; break;
    case 2: out += 'n2 '; break;
    case 1: out += 'never '; break;
    case 'two': out += 's2 '; break;
    case true: out += 'true '; break;
    case false: out += 'false '; break;
    case 3: out += 'n3 '; break;
    case 'one': out += 'never '; break;
    case 'three': out += 's3 ';
    case undefined: out += 'undefined ';
  }
  return out;
};
each(mixed, [ [ 1, 'n1 s1 ' ], [ 'one', 's1 ' ], [ 2, 'n2 ' ], [ 'two', 's2 ' ], [ true, 'true ' ], [ false, 'false ' ], [ null, 'null ' ], [ 3, 'n3 ' ], [ 'three', 's3 undefined ' ],
  [ undefined, 'undefined ' ], [ 4, 'default null ' ], [ 'four', 'default null ' ], [ '1', 'default null ' ], [ {}, 'default null ' ] ], 'mixed');

// other cases are looked at in their order, and only as long as none is found
let log = '';
const see = (name, value) => { log += name; return value; };
const ordered = x => {
  log = '';
  switch (see('x', x)) {
    case 1: return 'a';
    case 2: return 'b';
    case 3: return 'c';
    case see('p', any(4)): return 'd';
    case 4: return 'never';
    case 5: return 'e';
    case 6: return 'f';
    case 'x': return 'g';
    case 'y': return 'h';
    case see('q', any(1)): return 'never';
    case see('r', any('z')): return 'i';
    case 'z': return 'never';
  }
  return 'none';
};
for (const [ value, result, order ] of [ [ 1, 'a', 'x' ], [ 3, 'c', 'x' ], [ 4, 'd', 'xp' ], [ 5, 'e', 'xp' ], [ 6, 'f', 'xp' ], [ 'x', 'g', 'xp' ], [ 'y', 'h', 'xp' ], [ 'z', 'i', 'xpqr' ], [ 7, 'none', 'xpqr' ] ]) {
  eq(ordered(any(value)), result, `ordered ${value}`);
  eq(log, order, `order ${value}`);
}

const typeOf = x => {
  switch (typeof x) {
    case 'undefined': return 1;
    case 'number': case 'bigint': return 2;
    case 'string': return 3;
    case 'function': return 4;
    case 'object': return x === null ? 5 : 6;
    case 'nothing': return 7;
    default: return 8;
  }
};
each(typeOf, [ [ undefined, 1 ], [ 1, 2 ], [ 1n, 2 ], [ '', 3 ], [ '\u2014', 3 ], [ () => 1, 4 ], [ class {}, 4 ], [ Math.max, 4 ], [ null, 5 ], [ {}, 6 ], [ [], 6 ], [ /a/, 6 ], [ new Date(0), 6 ], [ true, 8 ], [ Symbol(), 8 ],
  [ new Proxy({}, {}), 6 ], [ new Proxy(() => 1, {}), 4 ] ], 'typeof');
const typeOfOnce = () => {
  let calls = 0;
  const get = () => { calls++; return 'text'; };
  switch (typeof get()) {
    case 'number': return -1;
    case 'boolean': return -2;
    case 'string': return calls;
  }
};
eq(typeOfOnce(), 1, 'typeof once');
const typeOfMissing = () => { switch (typeof notDeclaredAnywhere) { case 'undefined': return 1; case 'object': return 2; case 'function': return 3; } };
eq(typeOfMissing(), 1, 'typeof of nothing');

// loops, labels, declarations and functions in the cases
const machine = text => {
  let state = 0, words = 0, digits = 0;
  outer: for (let i = 0; i < text.length; i++) {
    const c = text.charCodeAt(i);
    switch (state) {
      case 0:
        switch (c) {
          case 32: continue;
          case 33: break outer;
          case 48: case 49: case 50: digits++; state = 2; continue outer;
        }
        state = 1;
        words++;
        break;
      case 1: { if (c === 32) state = 0; break; }
      case 2: { const isDigit = c >= 48 && c < 58; if (!isDigit) { state = 0; i--; } break; }
      default: throw new Error('state');
    }
  }
  return words * 100 + digits;
};
eq(machine('one 12 two 0x three! four'), 502, 'machine');
const scoped = x => {
  switch (x) {
    case 1: let a = 5; return () => a;
    case 2: { let a = 6; return () => a; }
    case 3: function f() { return 7; } return f;
  }
};
eq(scoped(any(1))(), 5, 'let in a case');
eq(scoped(any(2))(), 6, 'let in a block of a case');
eq(scoped(any(3))(), 7, 'function in a case');

const gen = function* (list) {
  for (const x of list) switch (x) {
    case 'go': yield 1; break;
    case 'stop': return yield 2;
    case 'on': yield* [ 3, 4 ];
    case 'fall': yield 5; break;
    case 'x': yield 6;
  }
};
eq([ ...gen([ 'go', 'on', 'x', 'no', 'fall', 'stop', 'go' ]) ].join(), '1,3,4,5,6,5,2', 'generator');

const truth = (a, b) => {
  switch (true) {
    case a > b: return 'more';
    case a < b: return 'less';
    case a === b: return 'same';
    default: return 'none';
  }
};
eq(truth(any(2), 1) + truth(any(1), 2) + truth(any(1), 1) + truth(any(NaN), 1), 'morelesssamenone', 'switch (true)');
console.log('ok');
