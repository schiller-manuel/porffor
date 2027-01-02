// methods named like those of DataViews: a view's own, those of classes that extend DataView, and those of other objects
const never = () => Math.random() > 2;
const any = x => JSON.parse(never() ? '1' : 'null') ?? x;
const show = x => typeof x === 'bigint' ? x + 'n' : Object.is(x, -0) ? '-0' : typeof x === 'object' ? JSON.stringify(x) : String(x);
const eq = (a, b, what) => { if (typeof a !== typeof b || show(a) !== show(b)) throw new Error(`${what}: ${show(a)}, not ${show(b)}`); };
const failed = f => { try { f(); } catch (e) { return e instanceof RangeError ? 'RangeError' : e instanceof TypeError ? 'TypeError' : String(e); } return 'nothing'; };
const view = (...list) => new DataView(new Uint8Array(list).buffer);

const byte = (v, at) => v.getUint8(at), put = (v, at, x) => v.setUint8(at, x), short = (v, at, le) => v.getUint16(at, le), long = (v, at, x) => v.setFloat64(at, x);
// a loop that looks at the object once
const sum = (v, n) => { let all = 0; for (let i = 0; i < n; i++) all += v.getUint8(i); return all; };
const texts = (v, n) => { let all = ''; for (let i = 0; i < n; i++) all += v.getUint8(i) + ' '; return all; };
const fill = (v, n, x) => { for (let i = 0; i < n; i++) v.setUint8(i, x); };

// own ones, put there in every way
const ways = {
  assigned: v => { v.getUint8 = at => 'own ' + at; },
  defined: v => { Object.defineProperty(v, 'getUint8', { value: at => 'own ' + at, configurable: true }); },
  getter: v => { Object.defineProperty(v, 'getUint8', { get: () => at => 'own ' + at, configurable: true }); },
  several: v => { Object.defineProperties(v, { getUint8: { value: at => 'own ' + at, configurable: true } }); },
  copied: v => { Object.assign(v, { getUint8: at => 'own ' + at }); },
  unnamed: v => { v[any('getUint8')] = at => 'own ' + at; },
  reflected: v => { Reflect.set(v, 'getUint8', at => 'own ' + at); },
  legacy: v => { v.__defineGetter__('getUint8', () => at => 'own ' + at); }
};
for (const name in ways) {
  const a = any(view(1, 2, 3)), b = any(view(4, 5, 6));
  eq(byte(a, 1), 2, 'before ' + name);
  eq(sum(a, 3), 6, 'loop before ' + name);
  ways[name](a);
  eq(byte(a, 1), 'own 1', name);
  eq(texts(a, 3), 'own 0 own 1 own 2 ', 'loop with ' + name);
  eq(byte(b, 1), 5, 'the other one beside ' + name);
  eq(short(a, 0), 258, 'its other methods with ' + name);
  eq(put(a, 1, 9), undefined, 'writes with ' + name);
  eq(short(a, 1), 9 * 256 + 3, 'written with ' + name);
  delete a.getUint8;
  eq(byte(a, 1), 9, 'after ' + name);
  eq(sum(a, 3), 13, 'loop after ' + name);
}

// properties with other names change nothing, neither do no functions in the place of methods
const named = any(view(7, 8));
named.more = 1;
eq(byte(named, 1) + named.more, 9, 'a property');
named.getUint16 = 5;
eq(failed(() => short(named, 0)), 'TypeError', 'no function');
eq(byte(named, 0), 7, 'the others');
named.getUint16 = undefined;
eq(failed(() => short(named, 0)), 'TypeError', 'undefined in front');

// one that is put there by what the call asks for
const late = any(view(1, 2, 3, 4)), adds = { valueOf() { late.getUint8 = () => 'late'; return 2; } };
eq(late.getUint8(adds), 3, 'the method is looked up before the place');
eq(late.getUint8(2), 'late', 'and is there later');

// in the middle of a loop
const turns = (v, n) => {
  let all = '';
  for (let i = 0; i < n; i++) {
    all += v.getUint8(i) + ' ';
    v.setInt8(i, i);
  }
  return all;
};
const changing = any(view(9, 9, 9, 9)); let writes = 0;
Object.defineProperty(changing, 'setInt8', { value(at, x) { writes++; DataView.prototype.setInt8.call(this, at, x + 1); if (at === 1) this.getUint8 = k => 'from ' + k; } });
eq(turns(changing, 4), '9 9 from 2 from 3 ', 'changed by a method');
eq(writes, 4, 'calls of the own one');

// another prototype
const moved = any(view(1, 2, 3));
eq(byte(moved, 2), 3, 'before it is moved');
Object.setPrototypeOf(moved, { getUint8: at => 'moved ' + at, __proto__: DataView.prototype });
eq(byte(moved, 2), 'moved 2', 'moved');
eq(texts(moved, 2), 'moved 0 moved 1 ', 'moved in a loop');
eq(short(moved, 0), 258, 'moved, further up');

// classes
class Counted extends DataView {
  count = 0;
  getUint8(at) { this.count++; return super.getUint8(at) + 100; }
  get getUint16() { return () => 'from a getter'; }
}
class Plain extends DataView { name = 'plain'; twice(at) { return this.getUint8(at) * 2; } }
const counted = any(new Counted(new Uint8Array([ 1, 2, 3 ]).buffer)), plain = any(new Plain(new Uint8Array([ 1, 2, 3 ]).buffer, 1));
eq(byte(counted, 1), 102, 'overridden');
eq(sum(counted, 3), 306, 'overridden in a loop');
eq(counted.count, 4, 'its field');
eq(short(counted, 0), 'from a getter', 'a getter of the class');
eq(byte(plain, 1), 3, 'inherited');
eq(plain.twice(0), 4, 'from a method');
eq(sum(plain, 2), 5, 'inherited in a loop');
eq(plain.name, 'plain', 'its other field');

// other objects
const other = { at: 5, getUint8(at) { return [ this.at, at ]; }, setUint8(at, x) { this.at = x; return 'set ' + at; }, setFloat64: undefined };
class Bytes { constructor(...list) { this.list = list; } getUint8(at) { return this.list[at]; } setUint8(at, x) { this.list[at] = x; } getUint16(at, le) { return le === undefined ? 'none' : le; } }
const mine = new Bytes(1, 2, 3);
eq(byte(any(other), 1), [ 5, 1 ], 'a method of an object');
eq(any(other).setUint8(3, 'x'), 'set 3', 'what it gives');
eq(byte(any(other), undefined), [ 'x', undefined ], 'its own conversions');
eq(failed(() => long(any(other), 0, 1)), 'TypeError', 'undefined');
eq(failed(() => long(any(mine), 0, 1)), 'TypeError', 'missing');
eq(byte(any(mine), 2), 3, 'a method of a class');
eq(sum(any(mine), 3), 6, 'in a loop');
fill(any(mine), 2, 1.5);
eq(mine.list.join(), '1.5,1.5,3', 'written by a loop');
eq(short(any(mine), 0), 'none', 'what was given');
eq(any(mine).getUint16(0, 'x'), 'x', 'another order');
eq(byte(any(mine), '1'), 1.5, 'its place as a text');

// what is no view can't be read by these methods, not even what stands in front of one
const real = view(3, 2, 1);
for (const x of [ Object.create(DataView.prototype), Object.create(real), new Proxy(real, {}), DataView.prototype ]) eq(failed(() => byte(any(x), 0)), 'TypeError', 'no view');
const bound = new Proxy(real, { get: (o, k) => typeof o[k] === 'function' ? o[k].bind(o) : o[k] });
eq(byte(any(bound), 0), 3, 'through a proxy');
eq(sum(any(bound), 3), 6, 'through a proxy in a loop');
fill(any(bound), 2, 8);
eq(real.getUint16(0), 8 * 257, 'written through a proxy');
eq(Reflect.get(real, 'getUint8').call(real, 2), 1, 'called from elsewhere');
eq(DataView.prototype.getUint8.call(any(real), 2), 1, 'called with it');
eq(any(real)[any('getUint8')](2), 1, 'by a name that is not known');

// async ones, waited for right where they are called
class Remote { constructor(...list) { this.list = list; } async getUint8(at) { return this.list[at]; } async setUint8(at, x) { this.list[at] = x; return 'sent'; } }
const asked = async (v, n) => {
  let all = '';
  for (let i = 0; i < n; i++) { const x = await v.getUint8(i); all += x + ' '; }
  const last = await v.setUint8(0, 7);
  return all + last + ' ' + await v.getUint8(0);
};
(async () => {
  eq(await asked(new Remote(1, 2), 2), '1 2 sent 7', 'async ones');
  eq(await asked(any(new Remote(3, 4)), 2), '3 4 sent 7', 'async ones of something unknown');
  eq(await asked(any(view(5, 6)), 2), '5 6 undefined 7', 'waiting for a view');
  eq(await asked(view(5, 6), 2), '5 6 undefined 7', 'waiting for a known view');
  eq(await asked(any(new Counted(new Uint8Array([ 1, 2 ]).buffer)), 2), '101 102 undefined 107', 'waiting for one of a class');
  eq(await asked(any(view(5)), 2).catch(e => e.constructor.name), 'RangeError', 'waiting for what is not there');
})().catch(e => { console.log(e); process.exitCode = 1; });
