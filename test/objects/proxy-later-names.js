
// what a proxy stands for can get more names, until something that only has the proxy closes it
const check = (name, got, want) => { if (got !== want) throw new Error(`${name}: ${got} instead of ${want}`); };
const never = () => Math.random() > 2;
const any = x => JSON.parse(never() ? '1' : 'null') ?? x;
const ends = f => { try { return String(f()); } catch (e) { return e.constructor.name; } };

const NOTE = Symbol('note');
const traps = {
  get: (state, k) => state.values[k],
  set(state, k, v) { state.values[k] = v; state.changed = k; return true; },
  has: (state, k) => k in state.values,
  deleteProperty(state, k) { state[NOTE] = k; return delete state.values[k]; },
  ownKeys: state => Reflect.ownKeys(state.values),
  getOwnPropertyDescriptor(state, k) {
    const d = Reflect.getOwnPropertyDescriptor(state.values, k);
    return d && { value: d.value, writable: true, enumerable: d.enumerable, configurable: true };
  },
  defineProperty(state, k) { 'use strict'; state.defined = k; return false; },
  getPrototypeOf: state => Object.getPrototypeOf(state.values),
  setPrototypeOf(state, p) { state.above = p; return false; }
};
const told = state => `${state.changed} ${String(state[NOTE])} ${state.defined} ${state.above === null}`;

// all that a trap writes arrives while the target is open
{
  const state = { values: { a: 1 }, id: 1 }, proxy = any(new Proxy(state, traps));
  check('nothing yet', told(state), 'undefined undefined undefined false');
  proxy.b = 2;
  check('set', told(state), 'b undefined undefined false');
  delete proxy.a;
  check('define', ends(() => Object.defineProperty(proxy, 'c', { value: 1 })), 'TypeError');
  check('another prototype', Reflect.setPrototypeOf(proxy, null), false);
  check('all', told(state), 'b a c true');
  check('keys', Object.keys(proxy).join(), 'b');
  check('has', `${'b' in proxy} ${'a' in proxy} ${'id' in proxy}`, 'true false false');
}

// closed, it gets no more
const closes = [ Object.preventExtensions, Object.freeze, Object.seal, Reflect.preventExtensions ];
for (const [ n, close ] of closes.entries()) {
  const state = { values: { a: 1 }, id: 2 }, proxy = any(new Proxy(state, traps));
  check('open', Object.isExtensible(proxy), true);
  // these list the names of the proxy after closing it, what they get isn't what the target has
  check('close', ends(() => close(proxy) && 'closed'), n === 1 || n === 2 ? 'TypeError' : 'closed');
  check('closed', Object.isExtensible(proxy), false);
  proxy.b = 2;
  check('sloppy', `${proxy.b} ${told(state)}`, '2 undefined undefined undefined false');
  delete proxy.a;
  check('sloppy symbol', told(state), 'undefined undefined undefined false');
  check('strict', ends(() => Reflect.defineProperty(proxy, 'c', { value: 1 })), 'TypeError');
  check('what it says is limited', [
    ends(() => 'id' in proxy), ends(() => 'b' in proxy), ends(() => 'zzz' in proxy), ends(() => Object.keys(proxy)),
    ends(() => Object.getOwnPropertyDescriptor(proxy, 'id')), ends(() => Object.getOwnPropertyDescriptor(proxy, 'b')), ends(() => Object.getPrototypeOf(proxy) === Object.prototype)
  ].join(), 'TypeError,true,false,TypeError,TypeError,TypeError,true');
  state.id = 3;
  state.values = { id: 4, values: 5 };
  check('what it has stays', `${state.id} ${proxy.id} ${Object.keys(proxy)} ${'id' in proxy}`, '3 4 id,values true');
}

// what it had got before can still be written
{
  const state = { values: { a: 1 }, id: 5 }, proxy = any(new Proxy(state, traps));
  proxy.a = 2;
  Reflect.preventExtensions(proxy);
  proxy.c = 3;
  delete proxy.a;
  check('there before', told(state), 'c undefined undefined false');
  check('undefined is a value', ends(() => 'changed' in proxy), 'TypeError');
}

// a name set to undefined is there, by functions of both kinds
const strictly = (o, v) => { 'use strict'; o.late = v; return o.late; }, loosely = (o, v) => { o.late = v; return o.late; };
const appends = (o, v) => { 'use strict'; o.text += v; return o.text; };
for (let i = 0; i < 4; i++) {
  const state = { values: { late: 1, text: '' }, id: 6 };
  if (i % 2) { state.late = undefined; state.text = 'x'; }
  const first = any(new Proxy(state, traps)), second = any(new Proxy(state, traps));
  check('before', `${loosely(state, state.late)} ${ends(() => 'late' in first)}`, 'undefined true');
  const other = { values: {}, id: 7 }, proxy = any(new Proxy(other, traps));
  if (i % 2) { other.late = undefined; other.text = 'x'; }
  Reflect.preventExtensions(i < 2 ? first : second);
  Reflect.preventExtensions(proxy);
  check('both proxies', `${Object.isExtensible(first)} ${Object.isExtensible(second)}`, 'false false');
  check('was there', strictly(state, i), i);
  check('loosely', loosely(other, i), i % 2 ? i : undefined);
  check('strictly', ends(() => strictly(other, i + 1)), i % 2 ? String(i + 1) : 'TypeError');
  check('append', ends(() => appends(other, 'y')), i % 2 ? 'xy' : 'TypeError');
  check('and after', `${other.late} ${other.text}`, i % 2 ? `${i + 1} xy` : 'undefined undefined');
}

// some have the name from the start
const both = has => has ? { values: {}, id: 8, late: 1 } : { values: {}, id: 9 };
for (let i = 0; i < 2; i++) {
  const o = both(i === 1), proxy = any(new Proxy(o, traps));
  Reflect.preventExtensions(proxy);
  check('from the start', ends(() => strictly(o, 5)), i ? '5' : 'TypeError');
  check('has', ends(() => 'late' in proxy), i ? 'TypeError' : 'false');
}

// instances of a class, and an object made before anything runs
class State { constructor(values) { this.values = values; } mark(v) { this.marked = v; return this.marked; } }
const early = new State({ e: 1 }), standing = any(new Proxy(early, traps));
for (let i = 0; i < 2; i++) {
  const o = i ? early : new State({ e: 1 }), proxy = i ? standing : any(new Proxy(o, traps));
  check('open instance', o.mark(1), 1);
  const p = new State({}), closed = any(new Proxy(p, traps));
  Reflect.preventExtensions(closed);
  check('closed instance', ends(() => p.mark(1)), 'TypeError');
  Reflect.preventExtensions(proxy);
  check('marked before', o.mark(2), 2);
  check('names', ends(() => Reflect.ownKeys(proxy)), 'TypeError');
  o.values = { values: 1, marked: 2 };
  check('own prototype', ends(() => Object.getPrototypeOf(proxy)), 'TypeError');
  check('its names', Reflect.ownKeys(proxy).join(), 'values,marked');
}
console.log('fine');
