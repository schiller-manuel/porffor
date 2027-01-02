
// conditions of values nobody knows while compiling: empty texts made in every way are false, whatever has an address
// is true, and numbers are as they are. a program without BigInts asks less, test/bigint/conditions.js has them
const unknown = x => process.argv.length > 90 ? null : x;
let failed = 0;
const check = (name, got, want) => {
  if (Object.is(got, want)) return;
  if (++failed < 20) console.log(`${name}: got ${String(got)}, expected ${String(want)}`);
};

const latin = unknown('abc'), wide = unknown('\u20acbc'), zero = unknown(0), buffer = new ArrayBuffer(8);
const long = unknown('0123456789').repeat(300) + latin; // not put together yet
// [ name, value, whether it's true ]
const VALUES = [
  [ 'undefined', undefined, false ], [ 'null', null, false ], [ 'false', false, false ], [ 'true', true, true ],
  [ '0', 0, false ], [ '-0', -0, false ], [ 'NaN', NaN, false ], [ '0 / 0', zero / zero, false ], [ '-NaN', -(zero / zero), false ],
  [ '1', 1, true ], [ '-1', -1, true ], [ '.5', .5, true ], [ '5e-324', 5e-324, true ], [ '-5e-324', -5e-324, true ], [ 'Infinity', Infinity, true ], [ '-Infinity', -Infinity, true ],
  [ '2 ** 32', 2 ** 32, true ], [ '2 ** 53', 2 ** 53, true ], [ '1e300', 1e300, true ], [ '2 ** -1074 / 2', 2 ** -1074 / unknown(2), false ],
  [ 'empty', '', false ], [ 'cut from bytes', latin.slice(1, 1), false ], [ 'cut from wide', wide.slice(2, 2), false ], [ 'substring', wide.substring(3), false ],
  [ 'replaced', latin.replace(/[a-z]+/, ''), false ], [ 'replaced wide', wide.replace(/.+/, ''), false ], [ 'joined', [ unknown(''), '' ].join(''), false ], [ 'added', unknown('') + unknown(''), false ],
  [ 'trimmed', unknown('  \n').trim(), false ], [ 'trimmed wide', unknown('\u2003').trim(), false ], [ 'repeated', wide.repeat(zero), false ], [ 'matched', /x*/.exec(latin)[0], false ],
  [ 'split', unknown('a,,b').split(',')[1], false ], [ 'made of nothing', String.fromCharCode(...unknown([])), false ], [ 'made of a list', String(unknown([])), false ], [ 'parsed', JSON.parse(unknown('""')), false ],
  [ 'text 0', '0', true ], [ 'text false', 'false', true ], [ 'space', ' ', true ], [ 'NUL', '\0', true ], [ 'wide NUL', '\0\u20ac'[0], true ], [ 'one of wide', wide[0], true ], [ 'rope', long, true ], [ 'number as text', String(zero), true ],
  [ 'object', {}, true ], [ 'without prototype', Object.create(null), true ], [ 'array', [], true ], [ 'array of 0', [ 0 ], true ], [ 'holes', new Array(3), true ],
  [ 'Boolean', new Boolean(false), true ], [ 'Number', new Number(0), true ], [ 'String', new String(''), true ], [ 'Date', new Date(NaN), true ], [ 'RegExp', /(?:)/, true ], [ 'Error', new Error(''), true ],
  [ 'arrow', () => 0, true ], [ 'class', class {}, true ], [ 'built-in', Math.max, true ], [ 'bound', Math.max.bind(null), true ], [ 'generator', (function* () {})(), true ], [ 'promise', Promise.resolve(0), true ],
  [ 'Map', new Map(), true ], [ 'Set', new Set(), true ], [ 'WeakMap', new WeakMap(), true ], [ 'Uint8Array', new Uint8Array(0), true ], [ 'ArrayBuffer', new ArrayBuffer(0), true ], [ 'DataView', new DataView(buffer), true ],
  [ 'Symbol', Symbol(), true ], [ 'Symbol of nothing', Symbol(''), true ], [ 'known symbol', Symbol.iterator, true ], [ 'proxy', new Proxy({}, {}), true ], [ 'proxy of a list', new Proxy([], {}), true ], [ 'global', globalThis, true ]
];

const WAYS = {
  if(x) { if (x) return true; return false; },
  else(x) { if (!x) return false; else return true; },
  twice: x => !!x,
  choice: x => x ? true : false,
  and: x => (x && 1) === 1,
  or: x => (x || 2) !== 2,
  both(x) { if (x && x) return true; return false; },
  either(x) { if (x || !x && zero) return true; return false; },
  while(x) { let n = 0; while (x) if (++n === 2) break; return n === 2; },
  do(x) { let n = 0; do n++; while (x && n < 2); return n === 2; },
  for(x) { let n = 0; for (; x && n < 2; n++); return n === 2; },
  Boolean: x => Boolean(x),
  property: x => { const o = unknown({ x }); return o.x ? true : false; },
  absent: x => { const o = unknown({ x }); return !o.y && !!o.x; },
  element: x => { const l = unknown([ x, 1 ]); return l[zero] ? true : false; },
  assigned: x => { const o = unknown({ x }); o.x &&= 7; return o.x === 7; },
  otherwise: x => { const o = unknown({ x }); o.x ||= 7; return !Object.is(o.x, 7); },
  result: x => { const f = unknown(() => x); return f() ? true : false; },
  filter: x => [ x ].filter(Boolean).length === 1,
  filterBy: x => unknown([ x ]).filter(y => y).length === 1,
  some: x => unknown([ x ]).some(y => y),
  every: x => unknown([ x, 1 ]).every(y => y),
  find: x => unknown([ x, 'last' ]).findIndex(y => y) === 0,
  trap: x => Reflect.set(new Proxy({}, { set: () => x }), 'a', 1),
  has: x => 'a' in new Proxy({}, { has: () => x }),
  done: x => { let n = 0; for (const y of { [Symbol.iterator]: () => ({ next: () => ({ done: n++ ? true : x, value: 1 }) }) }); return n === 1; },
  described: x => Object.getOwnPropertyDescriptor(Object.defineProperty({}, 'a', { enumerable: x }), 'a').enumerable
};
for (let round = 0; round < 3; round++) for (const [ name, x, want ] of VALUES) for (const way in WAYS) check(`${way} of ${name}`, WAYS[way](unknown(x)), want);

// of some kinds only
const PARTS = {
  'text or nothing': [ x => typeof x === 'string' ? x : undefined, x => { if (x) return x.length > 0; return false; } ],
  'text or null': [ x => typeof x === 'string' ? x : null, x => x ? true : false ],
  'number or nothing': [ x => typeof x === 'number' ? x : undefined, x => !!x ],
  'number or text': [ x => typeof x === 'number' || typeof x === 'string' ? x : '', x => { if (!x) return false; return true; } ],
  'boolean or text': [ x => typeof x === 'boolean' || typeof x === 'string' ? x : false, x => x ? true : false ],
  'list or nothing': [ x => Array.isArray(x) ? x : undefined, x => x ? true : false ]
};
for (const part in PARTS) for (const [ name, x, want ] of VALUES) {
  const [ only, asks ] = PARTS[part], y = only(unknown(x));
  check(`${part}: ${name}`, asks(y), want && y === x);
}
console.log(failed ? `${failed} failed` : 'fine');
if (failed) process.exitCode = 1;
