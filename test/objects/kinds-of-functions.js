// Functions that wait have a prototype and a constructor of their own: AsyncFunction, GeneratorFunction, AsyncGeneratorFunction.
const said = [], say = (...x) => said.push(x.map(String).join(' '));
const later = x => process.argv.length > 99 ? null : x;
const TAG = Symbol.toStringTag, tagOf = x => Object.prototype.toString.call(x);

// known functions
const wait = async () => 1, list = function* () {}, both = { async *m() {} }.m, plain = () => 1;
class Shop { async open() {} static *all() {} async *each() {} close() {} }
say(wait.constructor.name, list.constructor.name, both.constructor.name, plain.constructor.name);
say(wait[TAG], list[TAG], both[TAG], plain[TAG], new Shop().open.constructor.name, Shop.all.constructor.name);
say(tagOf(wait), tagOf(list), tagOf(both), tagOf(plain), tagOf(Shop.prototype.each));
const { constructor: AsyncFunction } = wait, GeneratorFunction = Object.getPrototypeOf(list).constructor, AsyncGeneratorFunction = Object.getPrototypeOf(async function* () {}).constructor;
say(wait instanceof AsyncFunction, plain instanceof AsyncFunction, list instanceof AsyncFunction, list instanceof GeneratorFunction, both instanceof AsyncGeneratorFunction, both instanceof AsyncFunction);
say(wait instanceof Function, list instanceof Function, wait instanceof Object, AsyncFunction === Function, AsyncFunction === GeneratorFunction);

// functions nothing is known of
for (const [ k, f ] of later([ [ 'wait', wait ], [ 'list', list ], [ 'both', both ], [ 'plain', plain ], [ 'open', Shop.prototype.open ], [ 'all', Shop.all ], [ 'each', Shop.prototype.each ], [ 'close', Shop.prototype.close ] ])) {
  const p = Object.getPrototypeOf(f);
  say(k, f.constructor.name, f[TAG], tagOf(f), p === Function.prototype, Object.getPrototypeOf(p) === Function.prototype, p.constructor === f.constructor, p[TAG]);
  say(k, f instanceof AsyncFunction, f instanceof GeneratorFunction, f instanceof AsyncGeneratorFunction, f instanceof Function, AsyncFunction.prototype.isPrototypeOf(f), Function.prototype.isPrototypeOf(f));
  say(k, typeof f.call, typeof f.bind, 'prototype' in f, f.constructor === Function, f.name);
}

// what programs do with this
const isAsync = f => f.constructor.name === 'AsyncFunction', isAsyncToo = f => f[TAG] === 'AsyncFunction', isGenerator = f => typeof f === 'function' && f.constructor.name === 'GeneratorFunction';
say(isAsync(wait), isAsync(plain), isAsyncToo(async () => 2), isAsyncToo(plain), isGenerator(list), isGenerator(plain), isGenerator(null));
const kinds = new Map();
for (const f of later([ wait, plain, list, both, async function named() {} ])) kinds.set(f.constructor, (kinds.get(f.constructor) ?? 0) + 1);
say([ ...kinds ].map(([ k, n ]) => k.name + n).join());

// the constructors themselves
for (const X of later([ AsyncFunction, GeneratorFunction, AsyncGeneratorFunction ])) {
  say(X.name, X.length, typeof X, Object.getPrototypeOf(X) === Function, X.prototype.constructor === X, Object.getOwnPropertyNames(X.prototype).sort(), Object.getOwnPropertyNames(X).sort());
  for (const d of [ Object.getOwnPropertyDescriptor(X.prototype, 'constructor'), Object.getOwnPropertyDescriptor(X, 'prototype'), Object.getOwnPropertyDescriptor(X.prototype, TAG) ]) say(d.writable, d.enumerable, d.configurable);
  const made = new X(), called = X();
  say(made.name, made instanceof X, called.constructor === X, called.length);
}
say(AsyncFunction.name, AsyncFunction.length, GeneratorFunction.prototype.prototype[TAG], GeneratorFunction.prototype.prototype.constructor === GeneratorFunction.prototype);
say(Object.getPrototypeOf(list.prototype) === GeneratorFunction.prototype.prototype, Object.getPrototypeOf(both.prototype) === AsyncGeneratorFunction.prototype.prototype);

// other prototypes, own properties and what the prototypes get
const other = async () => 3, lost = function* () {};
other.extra = 1; other.constructor = 'own'; Object.setPrototypeOf(lost, null);
say(other.extra, other.constructor, other[TAG], lost.constructor, lost[TAG], Object.getPrototypeOf(lost));
AsyncFunction.prototype.added = 5;
Object.defineProperty(GeneratorFunction.prototype, 'constructor', { value: 'changed' });
say(wait.added, (async () => 4).added, plain.added, list.added, list.constructor, both.constructor.name, later(list).constructor);

const want = [
  'AsyncFunction GeneratorFunction AsyncGeneratorFunction Function',
  'AsyncFunction GeneratorFunction AsyncGeneratorFunction undefined AsyncFunction GeneratorFunction',
  '[object AsyncFunction] [object GeneratorFunction] [object AsyncGeneratorFunction] [object Function] [object AsyncGeneratorFunction]',
  'true false false true true false',
  'true true true false false',
  'wait AsyncFunction AsyncFunction [object AsyncFunction] false true true AsyncFunction',
  'wait true false false true true true',
  'wait function function false false wait',
  'list GeneratorFunction GeneratorFunction [object GeneratorFunction] false true true GeneratorFunction',
  'list false true false true false true',
  'list function function true false list',
  'both AsyncGeneratorFunction AsyncGeneratorFunction [object AsyncGeneratorFunction] false true true AsyncGeneratorFunction',
  'both false false true true false true',
  'both function function true false m',
  'plain Function undefined [object Function] true false true undefined',
  'plain false false false true false true',
  'plain function function false true plain',
  'open AsyncFunction AsyncFunction [object AsyncFunction] false true true AsyncFunction',
  'open true false false true true true',
  'open function function false false open',
  'all GeneratorFunction GeneratorFunction [object GeneratorFunction] false true true GeneratorFunction',
  'all false true false true false true',
  'all function function true false all',
  'each AsyncGeneratorFunction AsyncGeneratorFunction [object AsyncGeneratorFunction] false true true AsyncGeneratorFunction',
  'each false false true true false true',
  'each function function true false each',
  'close Function undefined [object Function] true false true undefined',
  'close false false false true false true',
  'close function function false true close',
  'true false true false true false false',
  'AsyncFunction2,Function1,GeneratorFunction1,AsyncGeneratorFunction1',
  'AsyncFunction 1 function true true constructor length,name,prototype',
  'false false true',
  'false false false',
  'false false true',
  'anonymous true true 0',
  'GeneratorFunction 1 function true true constructor,prototype length,name,prototype',
  'false false true',
  'false false false',
  'false false true',
  'anonymous true true 0',
  'AsyncGeneratorFunction 1 function true true constructor,prototype length,name,prototype',
  'false false true',
  'false false false',
  'false false true',
  'anonymous true true 0',
  'AsyncFunction 1 Generator true',
  'true true',
  '1 function AsyncFunction() { [native code] } AsyncFunction undefined undefined null',
  '5 5 undefined undefined changed AsyncGeneratorFunction changed'
];
let wrong = 0;
for (let i = 0; i < Math.max(said.length, want.length); i++) if (said[i] !== want[i]) { wrong++; console.log(`got      ${said[i]}\nexpected ${want[i]}`); }
if (wrong) throw new Error(wrong + ' wrong');
