// a write calls the setter that is nearest: for classes made from others that is the one of Function.prototype
const said = [], say = x => said.push(x);
const sloppy = (o, v) => { o.key = v; }, strict = (o, v) => { 'use strict'; o.key = v; }, named = (o, k, v) => { o[k] = v; };
let called;
const tried = f => { called = 'none'; try { f(); } catch (e) { called = e.name; } return called; };

class A {}
class B extends A {}
class C extends B { static name2 = 'C'; }
class L extends Array {}
function F() {}
const things = { arrow: () => 1, F, A, B, C, L, bound: F.bind(null), method: { m() {} }.m, async: async () => 1, map: new Map(), list: new L(), object: new C(), plain: {} };
const show = () => Object.keys(things).map(x => x + ' ' + [ () => sloppy(things[x], 1), () => strict(things[x], 1), () => named(things[x], 'key', 1), () => Reflect.set(things[x], 'key', 1) ].map(tried)).forEach(say);
const setter = name => ({ configurable: true, set(v) { called = name; } });
Object.defineProperty(Object.prototype, 'key', setter('object'));
show();
Object.defineProperty(Function.prototype, 'key', setter('function'));
show();
Object.defineProperty(A, 'key', setter('A'));
show();
delete Object.prototype.key;
Object.defineProperty(Function.prototype, 'key', { value: 0 });
show();
say(Object.keys(B) + ' ' + Object.keys(L) + ' ' + ('key' in B) + ' ' + B.key + ' ' + L.key);

const want = [
  'arrow object,object,object,object',
  'F object,object,object,object',
  'A object,object,object,object',
  'B object,object,object,object',
  'C object,object,object,object',
  'L object,object,object,object',
  'bound object,object,object,object',
  'method object,object,object,object',
  'async object,object,object,object',
  'map object,object,object,object',
  'list object,object,object,object',
  'object object,object,object,object',
  'plain object,object,object,object',
  'arrow function,function,function,function',
  'F function,function,function,function',
  'A function,function,function,function',
  'B function,function,function,function',
  'C function,function,function,function',
  'L function,function,function,function',
  'bound function,function,function,function',
  'method function,function,function,function',
  'async function,function,function,function',
  'map object,object,object,object',
  'list object,object,object,object',
  'object object,object,object,object',
  'plain object,object,object,object',
  'arrow function,function,function,function',
  'F function,function,function,function',
  'A A,A,A,A',
  'B A,A,A,A',
  'C A,A,A,A',
  'L function,function,function,function',
  'bound function,function,function,function',
  'method function,function,function,function',
  'async function,function,function,function',
  'map object,object,object,object',
  'list object,object,object,object',
  'object object,object,object,object',
  'plain object,object,object,object',
  'arrow none,TypeError,none,none',
  'F none,TypeError,none,none',
  'A A,A,A,A',
  'B A,A,A,A',
  'C A,A,A,A',
  'L none,TypeError,none,none',
  'bound none,TypeError,none,none',
  'method none,TypeError,none,none',
  'async none,TypeError,none,none',
  'map none,none,none,none',
  'list none,none,none,none',
  'object none,none,none,none',
  'plain none,none,none,none',
  '  true undefined 0'
];
let wrong = 0;
for (let i = 0; i < Math.max(said.length, want.length); i++) if (said[i] !== want[i]) { wrong++; console.log(`got      ${said[i]}\nexpected ${want[i]}`); }
if (wrong) throw new Error(wrong + ' wrong');
