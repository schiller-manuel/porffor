// tables of bytes made while the program loads
const said = [], say = (...a) => { said.push(a.map(x => x === null ? 'null' : typeof x === "bigint" ? x + "n" : typeof x === "object" ? JSON.stringify(x, (k, v) => typeof v === "bigint" ? v + "n" : v) : String(x)).join(' ')); };
const late = process.argv.length > 50;
const whitespace = new Uint8Array(65536);
for (const c of ' \t\n\r\u00a0\ufeff\u2003') whitespace[c.charCodeAt(0)] = 1;
const isSpace = c => c !== undefined && whitespace[c.charCodeAt(0)] === 1;
const crc = new Uint32Array(256);
for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; crc[n] = c; }
const sum = s => { let c = 0xffffffff; for (let i = 0; i < s.length; i++) c = crc[(c ^ s.charCodeAt(i)) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
const seq = { Cdata: new Uint8Array([ 67, 68, 65, 84, 65, 91 ]), end: new Uint8Array([ 93, 93, 62 ]) };
const signed = new Int8Array(5), clamped = new Uint8ClampedArray([ 1.5, -3, 300, 2.5 ]), floats = new Float64Array([ 0.1, -0, NaN, 1e300 ]), small = new Float32Array([ 0.1, 2 ]), shorts = new Int16Array([ 70000, -1 ]), ints = new Int32Array([ 2 ** 31, 7 ]);
signed[0] = 200; signed[4] = -1; signed[9] = 3; signed[1] = '7'; signed[2] = undefined;
const empty = new Uint8Array(), none = new Uint16Array(3);
const buffer = new ArrayBuffer(8), view = new DataView(buffer), lone = new DataView(new ArrayBuffer(1));
const tag = x => Object.prototype.toString.call(x);
const tags = [ tag(view), tag(buffer), tag(new Map()), tag(Promise.resolve()), tag(lone) ].join();
const same = seq.Cdata === seq.Cdata, kinds = [ typeof seq.end, seq.end.length, whitespace.length, crc.byteLength, seq.end[0] + 1, seq.end[3], buffer.byteLength, seq.end instanceof Uint8Array, seq.end instanceof Object, Array.isArray(seq.end), seq.end.constructor === Uint8Array ];
const done = Promise.resolve(), five = Promise.resolve(5), text = Promise.resolve('text');
const holder = { list: seq.end, map: new Map([ [ 'bytes', signed ] ]) };
if (late) { holder.list = null; seq.Cdata = null; }
view.setInt16(2, 513);
say(isSpace(' '), isSpace('a'), isSpace('\ufeff'), isSpace('\u2003'), isSpace(undefined), whitespace[1], whitespace[70000]);
say(sum('hello world'), crc[255], crc[1]);
say(tags, kinds.join(), same);
say([ ...signed ].join(), [ ...clamped ].join(), [ ...floats ].join(), Object.is(floats[1], -0), [ ...small ].join(), [ ...shorts ].join(), [ ...ints ].join(), empty.length, [ ...none ].join());
say(new Uint8Array(buffer).join(), view.buffer === buffer, lone.byteLength, holder.list === seq.end, holder.map.get('bytes').join(), seq.Cdata.join());
for (const x of [ seq.end, ints ]) x[0] = 9;
say(seq.end.join(), ints.join(), JSON.stringify(seq.end), Object.keys(seq.end).join());
done.then(x => say('done', x));
five.then(x => say('five', x + 1));
say(await text, await five, await done, done === holder.none);

const want = [
  'true false true true false 0 undefined',
  '222957957 755167117 1996959894',
  '[object DataView],[object ArrayBuffer],[object Map],[object Promise],[object DataView] object,3,65536,1024,94,,8,true,true,false,true true',
  '-56,7,0,0,-1 2,0,255,2 0.1,0,NaN,1e+300 true 0.10000000149011612,2 4464,-1 -2147483648,7 0 0,0,0',
  '0,0,2,1,0,0,0,0 true 1 true -56,7,0,0,-1 67,68,65,84,65,91',
  '9,93,62 9,7 {"0":9,"1":93,"2":62} 0,1,2',
  'done undefined',
  'five 6',
  'text 5 undefined false'
];
setTimeout(() => {
  want.forEach((x, i) => { if (said[i] !== x) throw new Error(`line ${i + 1}: ${said[i]} instead of ${x}`); });
}, 50);
