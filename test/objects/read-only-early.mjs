const said = [], say = (...a) => { said.push(a.map(x => x === null ? 'null' : typeof x === "bigint" ? x + "n" : typeof x === "object" ? JSON.stringify(x, (k, v) => typeof v === "bigint" ? v + "n" : v) : String(x)).join(' ')); };
const tagOf = Symbol.toStringTag, has = Object.prototype.hasOwnProperty, text = Object.prototype.toString;
function rawTag(value) {
  const own = has.call(value, tagOf), tag = value[tagOf];
  let hidden = false;
  try { value[tagOf] = undefined; hidden = true; } catch (e) { hidden = e instanceof TypeError ? 'thrown' : 'odd'; }
  const r = text.call(value);
  if (hidden === true) if (own) value[tagOf] = tag; else delete value[tagOf];
  return r + ' ' + own + ' ' + hidden;
}
const loose = new Function('value', 'tagOf', 'var has = value.hasOwnProperty(tagOf); value[tagOf] = 5; var r = Object.prototype.toString.call(value) + has + typeof value[tagOf]; r += delete value[tagOf]; return r;');
const all = [ new DataView(new ArrayBuffer(1)), new Uint8Array(3), new Map(), new Set([ 1 ]), Promise.resolve(3), new ArrayBuffer(8), [ 1 ], { a: 1 }, () => 1, /x/g ];
const at = [];
for (const x of all) { try { at.push(rawTag(x)); } catch (e) { at.push(e.message); } }
const own = {};
own[tagOf] = 'Mine';
const mine = rawTag(own);
let second;
{ const b = new DataView(new ArrayBuffer(4)); second = [ b.byteLength, has.call(b, 'nothing'), 'getInt8' in b, b.nothing ]; }
say(at.join('\n'));
say(mine, own[tagOf], second);
say(loose(new DataView(new ArrayBuffer(1)), tagOf), loose(new Uint16Array(2), tagOf), loose({ q: 1 }, tagOf));
say(all.map(x => rawTag(x)).join('\n'));
class Named extends Map { get [Symbol.toStringTag]() { return 'Named'; } }
class Kept extends Map {}
const outcome = f => { try { return String(f()); } catch (e) { return e.name; } };
say(outcome(() => { const n = new Named(); n[Symbol.toStringTag] = 'x'; return text.call(n); }), outcome(() => { const k = new Kept(); k[Symbol.toStringTag] = 'x'; return text.call(k); }));
say(outcome(() => { const k = new Kept(); Object.defineProperty(k, Symbol.toStringTag, { value: 'mine', writable: true }); k[Symbol.toStringTag] = 'x'; return text.call(k); }));
say(outcome(() => { Math[Symbol.toStringTag] = 'x'; return text.call(Math); }), outcome(() => { const m = Object.create(Math); m[Symbol.toStringTag] = 'x'; return text.call(m); }));

const want = [
  "[object DataView] false thrown\n[object Uint8Array] false thrown\n[object Map] false thrown\n[object Set] false thrown\n[object Promise] false thrown\n[object ArrayBuffer] false thrown\n[object Array] false true\n[object Object] false true\n[object Function] false true\n[object RegExp] false true",
  '[object Object] true true Mine [4,false,true,null]',
  '[object DataView]falsestringtrue [object Uint16Array]falsestringtrue [object Object]falsenumbertrue',
  "[object DataView] false thrown\n[object Uint8Array] false thrown\n[object Map] false thrown\n[object Set] false thrown\n[object Promise] false thrown\n[object ArrayBuffer] false thrown\n[object Array] false true\n[object Object] false true\n[object Function] false true\n[object RegExp] false true",
  'TypeError TypeError',
  '[object x]',
  'TypeError TypeError'
];
want.forEach((x, i) => { if (said[i] !== x) throw new Error(`line ${i + 1}: ${said[i]} instead of ${x}`); });
