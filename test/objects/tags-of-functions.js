// What Object.prototype.toString says about functions that wait, in a program that never names their prototypes or the symbol.
const n = Math.random() < 2 ? 2 : 0, held = {};
const hide = x => { held['k' + n] = x; return held['k' + n]; };
const wait = async () => n, named = async function () { return n; }, list = function* () { yield n; }, both = async function* () { yield n; }, plain = () => n;
class Shop { async open() {} *all() {} async *each() {} close() {} static async start() {} }
const said = [];
const say = (name, got, want) => { if (got !== want) said.push(`${name}: ${got} instead of ${want}`); };

// what each of them is, is known
for (let i = 0; i < n; i++) {
  say('wait', Object.prototype.toString.call(wait), '[object AsyncFunction]');
  say('named', Object.prototype.toString.call(named), '[object AsyncFunction]');
  say('list', Object.prototype.toString.call(list), '[object GeneratorFunction]');
  say('both', Object.prototype.toString.call(both), '[object AsyncGeneratorFunction]');
  say('plain', Object.prototype.toString.call(plain), '[object Function]');
  say('class', Object.prototype.toString.call(Shop), '[object Function]');
  say('method', Object.prototype.toString.call(Shop.prototype.open), '[object AsyncFunction]');
  say('static method', Object.prototype.toString.call(Shop.start), '[object AsyncFunction]');
  say('one of two', Object.prototype.toString.call(i ? wait : plain), i ? '[object AsyncFunction]' : '[object Function]');
  say('one of three', Object.prototype.toString.call(i ? list : n > 5 ? both : wait), i ? '[object GeneratorFunction]' : '[object AsyncFunction]');
  say('made here', Object.prototype.toString.call(async () => i), '[object AsyncFunction]');
  say('what they give', Object.prototype.toString.call(list()) + Object.prototype.toString.call(both()) + Object.prototype.toString.call(wait()), '[object Generator][object AsyncGenerator][object Promise]');
}
// nothing is known
const names = [ 'AsyncFunction', 'AsyncFunction', 'GeneratorFunction', 'AsyncGeneratorFunction', 'Function', 'Function', 'AsyncFunction', 'GeneratorFunction', 'AsyncGeneratorFunction', 'Function', 'AsyncFunction' ];
const all = hide([ wait, named, list, both, plain, Shop, Shop.prototype.open, Shop.prototype.all, Shop.prototype.each, Shop.prototype.close, Shop.start ]);
for (let i = 0; i < names.length; i++) say('unknown ' + i, Object.prototype.toString.call(all[i]), `[object ${names[i]}]`);

if (said.length) throw new Error(said.join('\n'));
console.log('ok');
