// Object.hasOwn refuses null before it looks at the key, hasOwnProperty the other way round
const said = [];
const some = process.argv.length > 99, later = x => some ? { x } : x;
let asked = 0;
const key = name => ({ toString() { asked++; return name; } });
const broken = { get toString() { asked++; throw new RangeError('toString'); }, get valueOf() { asked++; throw new RangeError('valueOf'); } };
const symbol = { [Symbol.toPrimitive]() { asked++; throw new RangeError('toPrimitive'); } };
const tried = f => {
  asked = 0;
  let r;
  try { r = String(f()); } catch (e) { r = e.name; }
  said.push(`${r} ${asked}`);
};

tried(() => Object.hasOwn(null, broken));
tried(() => Object.hasOwn(undefined, symbol));
tried(() => Object.hasOwn(null, key('a')));
tried(() => Object.hasOwn(later(null), broken));
tried(() => Object.hasOwn(later(undefined), key('x')));
tried(() => Object.hasOwn(later({ a: 1 }), key('a')));
tried(() => Object.hasOwn(later({ a: 1 }), key('b')));
tried(() => Object.hasOwn({ a: 1 }, broken));
tried(() => Object.hasOwn({ a: 1 }, key('a')));
tried(() => Object.hasOwn('abc', key('1')));
tried(() => Object.prototype.hasOwnProperty.call(null, broken));
tried(() => Object.prototype.hasOwnProperty.call(undefined, key('a')));
tried(() => Object.prototype.hasOwnProperty.call(later(null), symbol));
tried(() => Object.prototype.hasOwnProperty.call(later({ b: 2 }), key('b')));
for (const o of [ null, { a: 1 }, undefined, { b: 2 } ]) {
  tried(() => Object.hasOwn(o, broken));
  tried(() => Object.hasOwn(o, key('a')));
  tried(() => Object.hasOwn(o, [ 'b' ]));
}

const want = [
  'TypeError 0',
  'TypeError 0',
  'TypeError 0',
  'TypeError 0',
  'TypeError 0',
  'true 1',
  'false 1',
  'RangeError 1',
  'true 1',
  'true 1',
  'RangeError 1',
  'TypeError 1',
  'RangeError 1',
  'true 1',
  'TypeError 0',
  'TypeError 0',
  'TypeError 0',
  'RangeError 1',
  'true 1',
  'false 0',
  'TypeError 0',
  'TypeError 0',
  'TypeError 0',
  'RangeError 1',
  'false 1',
  'true 0'
];
let wrong = 0;
for (let i = 0; i < Math.max(said.length, want.length); i++) if (said[i] !== want[i]) { wrong++; console.log(`got      ${said[i]}\nexpected ${want[i]}`); }
if (wrong) throw new Error(wrong + ' wrong');
