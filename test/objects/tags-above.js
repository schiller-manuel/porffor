// Tags a program puts on the language's own prototypes, as data and as getters: what is known of a value doesn't say how it is called.
const n = Math.random() < 2 ? 2 : 0, TAG = Symbol.toStringTag;
const said = [];
const say = (name, got, want) => { if (got !== want) said.push(`${name}: ${got} instead of ${want}`); };
class Small { constructor(x) { this.x = x; } }
class Large { constructor(x) { this.y = 1; this.x = x; } }
let count = 0;
const box = { v: 1 };
const shown = list => { let r = ''; for (let i = 0; i < n; i++) r = Object.prototype.toString.call(list); return r; };
const both = () => `${Object.prototype.toString.call(new Small(n))} ${Object.prototype.toString.call(new Large('b' + n))} ${new Small(n + 1)} ${String(new Large(n + 2))} ` + new Large(n + 3);

say('before', `${both()} ${shown([ n, 2, 3 ])} ${Object.prototype.toString.call(() => n)} ${Object.prototype.toString.call(/x/)}`, '[object Object] [object Object] [object Object] [object Object] [object Object] [object Array] [object Function] [object RegExp]');

// a getter sees what it's asked for, and can change what others keep
if (n) Object.defineProperty(Array.prototype, TAG, { get() { count++; box.v = 'text'; return 'List' + this.length; }, configurable: true });
let r = '';
const list = [ n, 2, 3 ];
for (let i = 0; i < n; i++) { box.v = i; r += Object.prototype.toString.call(list) + typeof box.v + count; }
say('a getter for arrays', r, '[object List3]string1[object List3]string2');
if (n) Object.defineProperty(Object.prototype, TAG, { get() { return 'T' + this.x; }, configurable: true });
say('a getter for all', both(), '[object T2] [object Tb2] [object T3] [object T4] [object T5]');

if (n) Object.defineProperty(Object.prototype, TAG, { value: 'All', configurable: true });
if (n) delete Array.prototype[TAG];
say('data for all', `${both()} ${shown([ n ])} ${Object.prototype.toString.call(() => n)} ${Object.prototype.toString.call(/x/)}`, '[object All] [object All] [object All] [object All] [object All] [object All] [object All] [object All]');
if (n) Object.defineProperty(Function.prototype, TAG, { value: 'Fn', configurable: true });
say('data for functions', `${Object.prototype.toString.call(() => n)} ${Object.prototype.toString.call(async () => n)} ${Object.prototype.toString.call(Small)}`, '[object Fn] [object AsyncFunction] [object Fn]');
if (n) { delete Function.prototype[TAG]; delete Object.prototype[TAG]; }
say('after', `${both()} ${shown([ n ])} ${Object.prototype.toString.call(() => n)}`, '[object Object] [object Object] [object Object] [object Object] [object Object] [object Array] [object Function]');

if (said.length) throw new Error(said.join('\n'));
console.log('ok');
