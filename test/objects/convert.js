// objects and arrays as text and numbers, with the methods that convert them changed in between
let failed = 0;
const check = (name, got, want) => {
  if (got === want || (got !== got && want !== want)) return;
  failed++;
  console.log(`${name}: got ${String(got)}, expected ${String(want)}`);
};
const thrown = fn => {
  try {
    fn();
  } catch (e) {
    return e.constructor.name;
  }
  return 'nothing';
};
const tagOf = x => Object.prototype.toString.call(x);
// all the ways at once
const all = x => String(x) + '|' + x + '|' + `${x}` + '|' + (x + '') + '|' + ('' + x) + '|' + (x == String(x));
const allOf = (text, value = text, same = true) => `${text}|${value}|${text}|${value}|${value}|${same}`;

// plain objects
for (let i = 0; i < 3; i++) {
  check('empty', all({}), allOf('[object Object]'));
  check('one key', all({ a: i }), allOf('[object Object]'));
  check('number', Number({ a: i }), NaN);
  check('minus', { a: i } - 1, NaN);
  check('less', { a: i } < { b: 1 }, false);
  check('less or equal', { a: i } <= { b: 1 }, true);
  check('tag', tagOf({ a: i }), '[object Object]');
  check('as a key', Object.keys({ [{ a: i }]: 1 })[0], '[object Object]');
  check('other keys', all({ tostring: 1, valueof: 2, join: 3 }), allOf('[object Object]'));
}

// without a prototype
const bare = Object.create(null);
for (let i = 0; i < 3; i++) {
  check('bare', thrown(() => String(bare)), 'TypeError');
  check('bare plus', thrown(() => bare + ''), 'TypeError');
  check('bare tag', tagOf(bare), '[object Object]');
}
bare.toString = () => 'bare';
check('bare with toString', all(bare), allOf('bare'));
bare[Symbol.toStringTag] = 'Bare';
check('bare with a tag', tagOf(bare), '[object Bare]');

// own methods that come and go, for the same object and for others of its shape
const make = () => ({ x: 1, y: 2 });
const one = make();
check('before', all(one), allOf('[object Object]'));
one.toString = () => 'one';
check('own toString', all(one), allOf('one'));
check('own toString tag', tagOf(one), '[object Object]');
check('same shape as before', all(make()), allOf('[object Object]'));
one.valueOf = () => 42;
check('own valueOf', all(one), allOf('one', '42', false));
check('own valueOf minus', one - 2, 40);
one.toString = undefined;
check('toString undefined', String(one), '42');
one.toString = 7;
check('toString no function', `${one}`, '42');
one.valueOf = () => ({});
check('nothing primitive', thrown(() => String(one)), 'TypeError');
delete one.toString;
check('toString deleted', all(one), allOf('[object Object]'));
delete one.valueOf;
check('valueOf deleted', all(one), allOf('[object Object]'));
one[Symbol.toPrimitive] = hint => 'hint ' + hint;
check('own toPrimitive', all(one), allOf('hint string', 'hint default', false));
check('own toPrimitive number', +{ [Symbol.toPrimitive]: hint => hint.length }, 6);
check('own toPrimitive tag', tagOf(one), '[object Object]');
one[Symbol.toPrimitive] = undefined;
check('toPrimitive undefined', all(one), allOf('[object Object]'));
one[Symbol.toPrimitive] = null;
check('toPrimitive null', all(one), allOf('[object Object]'));
one[Symbol.toPrimitive] = 1;
check('toPrimitive no function', thrown(() => String(one)), 'TypeError');
one[Symbol.toPrimitive] = () => ({});
check('toPrimitive to an object', thrown(() => one + ''), 'TypeError');
delete one[Symbol.toPrimitive];
check('toPrimitive deleted', all(one), allOf('[object Object]'));
one[Symbol.toStringTag] = 'One';
check('own tag', all(one), allOf('[object One]'));
one[Symbol.toStringTag] = 1;
check('own tag no text', all(one), allOf('[object Object]'));
delete one[Symbol.toStringTag];
check('own tag deleted', all(one), allOf('[object Object]'));

// accessors
const got = [];
const watched = {
  get toString() { got.push('toString'); return () => { got.push('call'); return {}; }; },
  get valueOf() { got.push('valueOf'); return () => 'v'; },
  get [Symbol.toPrimitive]() { got.push('toPrimitive'); return undefined; },
  get [Symbol.toStringTag]() { got.push('toStringTag'); return 'Watched'; }
};
check('accessors as text', String(watched), 'v');
check('accessors as a value', watched + '', 'v');
check('accessors tag', tagOf(watched), '[object Watched]');
check('order of accessors', got.join(), 'toPrimitive,toString,call,valueOf,toPrimitive,valueOf,toStringTag');

// classes, two levels, the methods change on either
class Base {
  constructor(x) { this.x = x; }
  toString() { return `<${this.x}>`; }
}
class Sub extends Base {
  valueOf() { return this.x; }
}
for (let i = 0; i < 3; i++) {
  check('class', all(new Base(i)), allOf(`<${i}>`));
  check('subclass', all(new Sub(i)), allOf(`<${i}>`, `${i}`, false));
  check('subclass minus', new Sub(i) - new Sub(1), i - 1);
  check('subclass less', new Sub(i) < new Sub(1), i < 1);
  check('subclass tag', tagOf(new Sub(i)), '[object Object]');
}
const sub = new Sub(5);
Base.prototype[Symbol.toPrimitive] = function (hint) { return hint + this.x; };
check('toPrimitive from the base class', all(sub), allOf('string5', 'default5', false));
Sub.prototype[Symbol.toPrimitive] = undefined;
check('undefined in between', all(sub), allOf('<5>', '5', false));
delete Sub.prototype[Symbol.toPrimitive];
delete Base.prototype[Symbol.toPrimitive];
check('gone again', all(sub), allOf('<5>', '5', false));
Sub.prototype.toString = () => 'sub';
check('toString of the subclass', all(sub), allOf('sub', '5', false));
delete Sub.prototype.toString;
delete Sub.prototype.valueOf;
check('both gone', all(sub), allOf('<5>'));
Object.defineProperty(Base.prototype, Symbol.toStringTag, { get() { return 'T' + this.x; }, configurable: true });
check('tag of the class', tagOf(sub), '[object T5]');
delete Base.prototype[Symbol.toStringTag];
check('tag of the class gone', tagOf(sub), '[object Object]');
Object.setPrototypeOf(Sub.prototype, { toString: () => 'other', [Symbol.toPrimitive]: undefined });
check('other base', all(sub), allOf('other'));
Object.setPrototypeOf(Sub.prototype, { [Symbol.toPrimitive]: () => 'third' });
check('third base', all(sub), allOf('third'));
Object.setPrototypeOf(Sub.prototype, null);
check('no base', thrown(() => String(sub)), 'TypeError');
Object.setPrototypeOf(sub, { __proto__: null, valueOf: () => 8 });
check('object with another prototype', all(sub), allOf('8'));

// prototypes that are dictionaries
const big = {};
for (let i = 0; i < 100; i++) big['key' + i] = i;
delete big.key5;
const child = Object.create(big);
check('dictionary', all(big), allOf('[object Object]'));
check('below a dictionary', all(child), allOf('[object Object]'));
big[Symbol.toPrimitive] = () => 'big';
check('toPrimitive in a dictionary', all(big), allOf('big'));
check('toPrimitive below a dictionary', all(child), allOf('big'));
delete big[Symbol.toPrimitive];
check('deleted in a dictionary', all(child), allOf('[object Object]'));
big.toString = () => 'big text';
check('toString in a dictionary', all(big), allOf('big text'));
check('toString below a dictionary', all(child), allOf('big text'));
delete big.toString;
big[Symbol.toStringTag] = 'Big';
check('tag in a dictionary', all(child), allOf('[object Big]'));
delete big[Symbol.toStringTag];
check('all deleted in a dictionary', all(big), allOf('[object Object]'));

// a proxy as prototype sees every lookup
const seen = [];
const proxied = Object.create(new Proxy({}, { get(target, key, receiver) { seen.push(String(key)); return Reflect.get(target, key, receiver); } }));
for (let i = 0; i < 2; i++) check('proxy as prototype', String(proxied), '[object Object]');
check('lookups at the proxy', seen.join(), 'Symbol(Symbol.toPrimitive),toString,Symbol(Symbol.toStringTag),Symbol(Symbol.toPrimitive),toString,Symbol(Symbol.toStringTag)');

// more shapes than are remembered
const many = [];
for (let i = 0; i < 300; i++) {
  const o = { ['k' + i]: i };
  if (i % 3 === 0) o.toString = () => 'k' + i;
  if (i % 5 === 0) o[Symbol.toPrimitive] = () => 'p' + i;
  many.push(o);
}
for (let round = 0; round < 3; round++) {
  let wrong = 0;
  for (let i = 0; i < 300; i++) if (String(many[i]) !== (i % 5 === 0 ? 'p' + i : i % 3 === 0 ? 'k' + i : '[object Object]')) wrong++;
  check('many shapes', wrong, 0);
}

// arrays
const holes = [ 1, , 3, undefined, null ];
for (let i = 0; i < 3; i++) {
  check('no elements', all([]), allOf(''));
  check('one element', all([ i ]), allOf(`${i}`));
  check('mixed', all([ i, 'a', true, 1.5, 'ü', 'д' ]), allOf(`${i},a,true,1.5,ü,д`));
  check('holes', all(holes), allOf('1,,3,,'));
  check('nested', all([ [ 1, [ 2, 3 ] ], [], [ [] ], {} ]), allOf('1,2,3,,,[object Object]'));
  check('array as a number', [ 7 ] * 2, 14);
  check('array minus', [ 1, 2 ] - 1, NaN);
  check('array less', [ 2 ] < [ 10 ], false);
  check('array equal', [ 1, 2 ] == '1,2', true);
  check('array tag', tagOf([ i ]), '[object Array]');
  check('array as a key', { '1,2': 'yes' }[[ 1, 2 ]], 'yes');
}
check('symbol in an array', thrown(() => String([ Symbol() ])), 'TypeError');
check('bare object in an array', thrown(() => [ Object.create(null) ] + ''), 'TypeError');
check('array with keys', all(Object.assign([ 1, 2 ], { x: 1 })), allOf('1,2'));
check('own join', all(Object.assign([ 1, 2 ], { join: () => 'joined' })), allOf('joined'));
check('own join no function', all(Object.assign([ 1, 2 ], { join: 1 })), allOf('[object Array]'));
check('own toString of an array', all(Object.assign([ 1, 2 ], { toString: () => 'text' })), allOf('text'));
check('own tag of an array', tagOf(Object.assign([ 1, 2 ], { [Symbol.toStringTag]: 'A' })), '[object A]');
class List extends Array {
  join(sep) { return 'list' + this.length + String(sep); }
}
check('subclass of Array', all(List.of(1, 2)), allOf('list2undefined'));
check('subclass tag', tagOf(new List()), '[object Array]');
const moved = [ 1, 2 ];
Object.setPrototypeOf(moved, { toString: () => 'moved' });
check('array with another prototype', all(moved), allOf('moved'));
Object.setPrototypeOf(moved, null);
check('array without a prototype', thrown(() => String(moved)), 'TypeError');
check('array without a prototype tag', tagOf(moved), '[object Array]');

// an element's conversion changes the array
const changing = [ 1, { toString() { changing[2] = 'new'; changing.length = 3; return 'o'; } }, 3, 4 ];
check('changed while joined', String(changing), '1,o,new,');

// what Array.prototype and Object.prototype have
const objectProto = Object.prototype, arrayProto = Array.prototype;
const objectText = objectProto.toString, objectValue = objectProto.valueOf, arrayText = arrayProto.toString, arrayJoin = arrayProto.join;
const plain = { q: 1 }, list = [ 1, 2 ];
const both = () => all(plain) + ' ' + all(list) + ' ' + objectText.call(plain) + objectText.call(list);
const usual = `${allOf('[object Object]')} ${allOf('1,2')} [object Object][object Array]`;
const swap = (name, change, want, restore) => {
  check(name + ', before', both(), usual);
  change();
  check(name, both(), want);
  check(name + ', again', both(), want);
  restore();
  check(name + ', after', both(), usual);
};
const tags = '[object Object][object Array]';
swap('Object toString replaced', () => { objectProto.toString = () => 'ot'; }, `${allOf('ot')} ${allOf('1,2')} ${tags}`, () => { objectProto.toString = objectText; });
swap('Object valueOf replaced', () => { objectProto.valueOf = () => 'ov'; }, `${allOf('[object Object]', 'ov', false)} ${allOf('1,2', arrayProto.hasOwnProperty('valueOf') ? '1,2' : 'ov', arrayProto.hasOwnProperty('valueOf'))} ${tags}`, () => { objectProto.valueOf = objectValue; });
swap('Object toString deleted', () => { delete objectProto.toString; objectProto.valueOf = () => 'only'; }, `${allOf('only')} ${allOf('1,2', arrayProto.hasOwnProperty('valueOf') ? '1,2' : 'only', arrayProto.hasOwnProperty('valueOf'))} ${tags}`, () => {
  objectProto.valueOf = objectValue;
  Object.defineProperty(objectProto, 'toString', { value: objectText, writable: true, configurable: true, enumerable: false });
});
swap('Object toPrimitive', () => { objectProto[Symbol.toPrimitive] = () => 'op'; }, `${allOf('op')} ${allOf('op')} ${tags}`, () => { delete objectProto[Symbol.toPrimitive]; });
swap('Object tag', () => { objectProto[Symbol.toStringTag] = 'Tag'; }, `${allOf('[object Tag]')} ${allOf('1,2')} [object Tag][object Tag]`, () => { delete objectProto[Symbol.toStringTag]; });
swap('Object toString accessor', () => { Object.defineProperty(objectProto, 'toString', { get: () => () => 'oa', configurable: true }); }, `${allOf('oa')} ${allOf('1,2')} ${tags}`, () => {
  Object.defineProperty(objectProto, 'toString', { value: objectText, writable: true, configurable: true, enumerable: false });
});
swap('Array toString replaced', () => { arrayProto.toString = () => 'at'; }, `${allOf('[object Object]')} ${allOf('at')} ${tags}`, () => { arrayProto.toString = arrayText; });
swap('Array join replaced', () => { arrayProto.join = () => 'aj'; }, `${allOf('[object Object]')} ${allOf('aj')} ${tags}`, () => { arrayProto.join = arrayJoin; });
swap('Array join deleted', () => { delete arrayProto.join; }, `${allOf('[object Object]')} ${allOf('[object Array]')} ${tags}`, () => {
  Object.defineProperty(arrayProto, 'join', { value: arrayJoin, writable: true, configurable: true, enumerable: false });
});
swap('Array toString deleted', () => { delete arrayProto.toString; }, `${allOf('[object Object]')} ${allOf('[object Array]')} ${tags}`, () => {
  Object.defineProperty(arrayProto, 'toString', { value: arrayText, writable: true, configurable: true, enumerable: false });
});
swap('Array toPrimitive', () => { arrayProto[Symbol.toPrimitive] = () => 'ap'; }, `${allOf('[object Object]')} ${allOf('ap')} ${tags}`, () => { delete arrayProto[Symbol.toPrimitive]; });
swap('Array tag', () => { arrayProto[Symbol.toStringTag] = 'Arr'; }, `${allOf('[object Object]')} ${allOf('1,2')} [object Object][object Arr]`, () => { delete arrayProto[Symbol.toStringTag]; });
const between = Object.create(objectProto, { toString: { value: () => 'between' } });
Object.setPrototypeOf(arrayProto, between);
check('prototype between', both(), usual);
delete arrayProto.toString;
check('toString from between', all(list), allOf('between'));
Object.defineProperty(arrayProto, 'toString', { value: arrayText, writable: true, configurable: true, enumerable: false });
Object.setPrototypeOf(arrayProto, objectProto);
check('nothing between', both(), usual);

// of all kinds
const kinds = [
  [ undefined, 'Undefined' ], [ null, 'Null' ], [ 1, 'Number' ], [ 'a', 'String' ], [ 'д', 'String' ], [ true, 'Boolean' ], [ Symbol(), 'Symbol' ], [ 1n, 'BigInt' ],
  [ Object(1), 'Number' ], [ Object('a'), 'String' ], [ Object(false), 'Boolean' ], [ () => {}, 'Function' ], [ async () => {}, 'AsyncFunction' ], [ function* () {}, 'GeneratorFunction' ],
  [ class {}, 'Function' ], [ new Error('x'), 'Error' ], [ new TypeError('x'), 'Error' ], [ new Date(0), 'Date' ], [ /x/, 'RegExp' ], [ new Map(), 'Map' ], [ new Set(), 'Set' ],
  [ new WeakMap(), 'WeakMap' ], [ new WeakSet(), 'WeakSet' ], [ Promise.resolve(), 'Promise' ], [ new ArrayBuffer(1), 'ArrayBuffer' ], [ new Uint8Array(1), 'Uint8Array' ],
  [ new DataView(new ArrayBuffer(1)), 'DataView' ], [ [][Symbol.iterator](), 'Array Iterator' ], [ new Map().keys(), 'Map Iterator' ], [ Math, 'Math' ], [ JSON, 'JSON' ],
  [ new Proxy({}, {}), 'Object' ], [ new Proxy([], {}), 'Array' ]
];
for (let i = 0; i < 2; i++) for (const [ value, kind ] of kinds) check('kind', tagOf(value), `[object ${kind}]`);
check('regexp', all(/a\/b/g), allOf('/a\\/b/g'));
check('error', all(new RangeError('far')), allOf('RangeError: far'));
check('function', String(function f(a) { return a; }).startsWith('function'), true);
check('boxed number', all(Object(5)), allOf('5'));
check('boxed text', all(Object('t')), allOf('t'));
check('typed array', all(new Uint8Array([ 1, 2, 3 ])), allOf('1,2,3'));
check('map', all(new Map([ [ 1, 2 ] ])), allOf('[object Map]'));
check('date hint', new Date(0) + 1, String(new Date(0)) + '1');
check('date number', new Date(5) - 1, 4);
check('symbol', thrown(() => Symbol() + ''), 'TypeError');
check('proxy', all(new Proxy({}, {})), allOf('[object Object]'));

if (failed) throw new Error(`${failed} checks failed`);
console.log('ok');
