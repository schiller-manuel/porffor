// Object.prototype.toString of values whose tag is changed on what they inherit from: numbers, other texts, none at all.
const toString = Object.prototype.toString, hide = x => new Proxy({ x }, {}).x;
class Mine {}
// what it is, its name without a tag, its name with the one it inherits
const kinds = hide([
  [ async () => {}, 'Function', 'AsyncFunction' ], [ function* () {}, 'Function', 'GeneratorFunction' ], [ async function* () {}, 'Function', 'AsyncGeneratorFunction' ], [ new Proxy(async () => {}, {}), 'Function', 'AsyncFunction' ],
  [ new Map(), 'Object', 'Map' ], [ new Set(), 'Object', 'Set' ], [ Promise.resolve(), 'Object', 'Promise' ], [ Symbol(), 'Object', 'Symbol' ], [ 1n, 'Object', 'BigInt' ], [ new WeakMap(), 'Object', 'WeakMap' ],
  [ new ArrayBuffer(1), 'Object', 'ArrayBuffer' ], [ new Mine(), 'Object' ], [ () => {}, 'Function' ], [ Mine, 'Function' ], [ [], 'Array' ], [ 'a', 'String' ], [ 5, 'Number' ], [ new Date(0), 'Date' ]
]);
const tag = hide(Symbol.toStringTag);
const above = [];
for (const [ x ] of kinds) { const p = Object.getPrototypeOf(x); if (Object.hasOwn(p, tag)) above.push(p); }

const check = (name, want) => {
  for (let round = 0; round < 2; round++) for (const kind of kinds) {
    const got = toString.call(kind[0]);
    if (got !== `[object ${want(kind)}]`) throw new Error(`${name}, round ${round}: ${got} instead of ${want(kind)}`);
  }
};
const change = value => { for (const p of above) Object.defineProperty(p, tag, { value, configurable: true }); };
const without = ([ , plain ]) => plain, tagged = text => ([ , plain, own ]) => own ? text : plain;

check('untouched', ([ , plain, own ]) => own ?? plain);
change(5);
check('a number', without);
change('Other');
check('another text', tagged('Other'));
change('\u4e00\u4e8c');
check('a text of two bytes', tagged('\u4e00\u4e8c'));
change('');
check('an empty text', tagged(''));
change(undefined);
check('undefined', without);
change(Object('Text'));
check('an object', without);
let count = 0;
for (const p of above) Object.defineProperty(p, tag, { get() { 'use strict'; return typeof this + ++count; }, configurable: true });
check('a getter', ([ x, plain, own ]) => own ? typeof x + count : plain);
for (const p of above) delete p[tag];
check('deleted', without);
Object.prototype[tag] = 'All';
check('on Object.prototype', () => 'All');
Mine.prototype[tag] = 'Mine';
check('on a class too', ([ x ]) => x instanceof Mine ? 'Mine' : 'All');
delete Object.prototype[tag];
check('only on the class', ([ x, plain ]) => x instanceof Mine ? 'Mine' : plain);

// tags that grow, and two that take turns
const grows = { [Symbol.toStringTag]: 'a' }, hidden = hide({ [Symbol.toStringTag]: 'a' });
let text = 'a';
for (let i = 0; i < 100; i++) {
  text += 'b';
  grows[Symbol.toStringTag] += 'b';
  hidden[tag] += 'b';
  for (const x of [ grows, hidden, grows, grows, hidden, hidden ]) if (toString.call(x) !== '[object ' + text + ']') throw new Error(`${toString.call(x)} instead of ${text}`);
}
for (let i = 0; i < 100; i++) {
  hidden[tag] = i & 1 ? 'odd' : 'two';
  grows[Symbol.toStringTag] = String(i);
  if (toString.call(hidden) !== (i & 1 ? '[object odd]' : '[object two]') || toString.call(grows) !== `[object ${i}]` || toString.call(grows) !== `[object ${i}]`) throw new Error(`${toString.call(hidden)} ${toString.call(grows)} in turn ${i}`);
}
// what is made of an answer doesn't change the next one
for (let round = 0; round < 3; round++) for (const [ x, want ] of [ [ grows, '[object 99]' ], [ hidden, '[object odd]' ], [ kinds[4][0], '[object Object]' ] ]) {
  let longer = toString.call(x), other = toString.call(x);
  for (let i = 0; i < 50; i++) { longer += 'x'; other += i; }
  if (toString.call(x) !== want || longer !== want + 'x'.repeat(50) || !other.startsWith(want + '0123') || other.length !== want.length + 90) throw new Error(`${toString.call(x)}, ${longer}, ${other}`);
}
console.log('ok');
