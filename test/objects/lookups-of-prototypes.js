// a lookup remembers that a key is absent and where a prototype has it
function check(name, actual, expected) {
  if (actual !== expected) throw new Error(name + ': got ' + String(actual) + ', expected ' + String(expected));
}
// known only when it runs, else the compiler does all of it
const run = process.argv.length < 5;

// asks two places often, changes something, asks again
const steps = (name, o, changes, wanted) => {
  const got = [];
  for (let i = 0; i <= changes.length; i++) {
    let last, same = 0;
    for (let k = 0; k < 400; k++) {
      const now = k & 1 ? o.key : o.key;
      if (now === last) same++;
      last = now;
    }
    got.push(same < 399 ? 'unsteady' : last);
    if (i < changes.length) changes[i]();
  }
  check(name, got.map(String).join(), wanted);
};
const over = (p, own) => Object.assign(Object.create(run ? p : null), own);

{
  const p = { before: 1, key: 2 }, o = over(p, { own: 1 });
  steps('changed on the prototype', o, [ () => { p.key = 3; }, () => { delete p.before; }, () => { p.more = 1; }, () => { delete p.key; }, () => { p.key = 4; },
    () => Object.defineProperty(p, 'key', { get() { return this.own + 9; } }), () => { o.own = 2; }, () => Object.defineProperty(p, 'key', { value: 5 }) ], '2,3,3,3,undefined,4,10,11,5');
}
{
  const p = over(null, { a: 1 }), q = over(p, { b: 1 }), o = over(q, { own: 1 });
  steps('absent, then added', o, [ () => { p.key = 1; }, () => { q.key = 2; }, () => { o.key = 3; }, () => { delete o.key; }, () => { delete q.key; }, () => { delete p.key; } ], 'undefined,1,2,3,2,1,undefined');
}
{
  const o = over({ a: 1 }, { own: 1 });
  steps('added to Object.prototype', o, [ () => { Object.prototype.key = 1; }, () => { delete Object.prototype.key; } ], 'undefined,1,undefined');
}
{
  const o = over({ a: 1 }, { own: 1 });
  steps('another prototype', o, [ () => Object.setPrototypeOf(o, { key: 1 }), () => Object.setPrototypeOf(o, { b: 1, key: 2 }), () => Object.setPrototypeOf(o, null), () => Object.setPrototypeOf(o, over({ key: 3 }, { c: 1 })),
    () => Object.setPrototypeOf(Object.getPrototypeOf(o), { d: 1 }) ], 'undefined,1,2,undefined,3,undefined');
}
{
  const p = { key: 1 }, o = over(p, { own: 1 });
  steps('frozen', o, [ () => Object.freeze(p), () => { try { p.key = 2; } catch {} } ], '1,1,1');
}
{
  const target = { key: 1 }, o = over(new Proxy(target, {}), { own: 1 });
  steps('over a proxy', o, [ () => { target.key = 2; }, () => { delete target.key; } ], '1,2,undefined');
}
{
  const f = () => 1, list = [ 1 ];
  steps('of a function', f, [ () => { Function.prototype.key = 1; }, () => { f.key = 2; }, () => { delete f.key; }, () => { delete Function.prototype.key; } ], 'undefined,1,2,1,undefined');
  steps('of an array', list, [ () => { Array.prototype.key = 1; }, () => { list.key = 2; }, () => { delete list.key; }, () => { delete Array.prototype.key; } ], 'undefined,1,2,1,undefined');
}

{ // many keys on a prototype, as many places
  const many = {
    k0: 0, k1: 1, k2: 2, k3: 3, k4: 4, k5: 5, k6: 6, k7: 7, k8: 8, k9: 9, k10: 10, k11: 11, k12: 12, k13: 13, k14: 14, k15: 15,
    k16: 16, k17: 17, k18: 18, k19: 19, k20: 20, k21: 21, k22: 22, k23: 23, k24: 24, k25: 25, k26: 26, k27: 27, k28: 28, k29: 29, k30: 30, k31: 31,
    k32: 32, k33: 33, k34: 34, k35: 35, k36: 36, k37: 37, k38: 38, k39: 39, k40: 40, k41: 41, k42: 42, k43: 43, k44: 44, k45: 45, k46: 46, k47: 47,
    k48: 48, k49: 49, k50: 50, k51: 51, k52: 52, k53: 53, k54: 54, k55: 55, k56: 56, k57: 57, k58: 58, k59: 59, k60: 60, k61: 61, k62: 62, k63: 63,
    k64: 64, k65: 65, k66: 66, k67: 67, k68: 68, k69: 69, k70: 70, k71: 71, k72: 72, k73: 73, k74: 74, k75: 75, k76: 76, k77: 77, k78: 78, k79: 79,
    k80: 80, k81: 81, k82: 82, k83: 83, k84: 84, k85: 85, k86: 86, k87: 87, k88: 88, k89: 89, k90: 90, k91: 91, k92: 92, k93: 93, k94: 94, k95: 95,
    k96: 96, k97: 97, k98: 98, k99: 99, k100: 100, k101: 101, k102: 102, k103: 103, k104: 104, k105: 105, k106: 106, k107: 107, k108: 108, k109: 109, k110: 110, k111: 111,
    k112: 112, k113: 113, k114: 114, k115: 115, k116: 116, k117: 117, k118: 118, k119: 119, k120: 120, k121: 121, k122: 122, k123: 123, k124: 124, k125: 125, k126: 126, k127: 127,
    k128: 128, k129: 129,
  };
  const o = over(many, { own: 1 });
  let sum = 0;
  for (let i = 0; i < (run ? 300 : 0); i++) sum += o.k0 + o.k7 + o.k8 + o.k63 + o.k64 + o.k118 + o.k119 + o.k120 + o.k127 + o.k128 + o.k129;
  check('many keys', sum, 264900);
}

{ // a key further on than a place can remember, others lack it there
  let wrong = 0;
  for (let i = 0; i < (run ? 8 : 0); i++) {
    const o = over({}, { ['own' + i]: 1 }), many = over({}, { ['many' + i]: 1 });
    for (let k = 1; k < 240; k++) Object.defineProperty(many, 'k' + k, { value: 'text ' + k, writable: true, configurable: true });
    for (let k = 0; k < 8; k++) if ((k < 4 ? o : many).k226 !== (k < 4 ? undefined : 'text 226')) wrong++;
  }
  check('far keys', wrong, 0);
}

{ // one place, more kinds of objects than it remembers
  const all = [];
  for (let i = 0; i < 40; i++) {
    const p = i % 4 === 0 ? null : i % 4 === 1 ? { a: 1 } : { b: 1, key: i }, o = over(p, { ['own' + i]: 1 });
    if (i % 4 === 3) o.key = -i;
    all.push(o);
  }
  let sum = 0, absent = 0;
  for (let i = 0; i < (run ? 20000 : 0); i++) {
    const got = all[i * 7 % 40].key;
    if (got === undefined) absent++;
    else sum += got;
  }
  check('many kinds', sum + ' ' + absent, '-5000 10000');
}

{ // prototypes die and others get their memory: eight get known well, then come many with other keys
  const kinds = [ [ 0, 1 ], [ 1, 2 ], [ 2, 1 ], [ 0, 2 ] ], each = 24000;
  let known = [], litter, wrong = 0;
  for (let i = 0; i < (run ? 8 * each : 0); i++) {
    const at = i % each, [ well, rest ] = kinds[(i / each | 0) & 3];
    let o = known[at & 7];
    if (at < 8 || at >= 32) {
      // without a constructor they'd soon get no more shapes
      const p = Object.create(null), kind = at < 8 ? well : rest;
      p.constructor = null;
      if (kind === 2) p.early = i;
      if (kind === 0) p.other = i;
      else p.late = -1 - i;
      o = Object.create(p);
      if (at < 8) known[at] = o;
      litter = new Array(64).fill(i);
    }
    // flagged, so that where they have it is remembered at once
    if (at < 8 && o.nowhere !== undefined) wrong++;
    const got = o.late;
    if (at < 32 ? well === 0 ? got !== undefined : got !== -1 - i + (at & 24) : got !== -1 - i) wrong++;
    if (at === 31) known = [];
  }
  check('memory used again', wrong + ' ' + litter.length, '0 64');
}
