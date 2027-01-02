// methods of DataView.prototype that are replaced, taken away or looked at when they're asked for
const never = () => Math.random() > 2;
const any = x => JSON.parse(never() ? '1' : 'null') ?? x;
const eq = (a, b, what) => { if (!Object.is(a, b)) throw new Error(`${what}: ${String(a)}, not ${String(b)}`); };
const failed = f => { try { f(); } catch (e) { return e instanceof TypeError ? 'TypeError' : String(e); } return 'nothing'; };

const view = any(new DataView(new Uint8Array([ 1, 2, 3, 4, 5, 6, 7, 8 ]).buffer)), known = new DataView(new Uint8Array([ 1, 2, 3, 4 ]).buffer);
const read = { byte: (v, at) => v.getUint8(at), short: (v, at) => v.getUint16(at), long: (v, at) => v.getUint32(at), signed: (v, at) => v.getInt8(at) };
const sum = (v, n) => { let all = ''; for (let i = 0; i < n; i++) all += v.getUint16(i) + ' '; return all; };
const put = (v, at, x) => v.setInt16(at, x);

eq(read.short(view, 0), 258, 'before');
eq(sum(view, 2), '258 515 ', 'loop before');
put(view, 6, -2);
eq(read.byte(view, 7), 254, 'written before');

const { getUint16, getUint32 } = DataView.prototype;
DataView.prototype.getUint16 = function (at) { return `mine ${at} ${getUint16.call(this, at)}`; };
eq(read.short(view, 0), 'mine 0 258', 'replaced');
eq(read.short(known, 1), 'mine 1 515', 'replaced, known');
eq(sum(view, 2), 'mine 0 258 mine 1 515 ', 'replaced, loop');
eq(read.byte(view, 1), 2, 'the others stay');

let asked = 0;
Object.defineProperty(DataView.prototype, 'getUint32', { get() { asked++; return getUint32; }, configurable: true });
eq(read.long(view, 0), 0x1020304, 'a getter');
eq(read.long(view, 1), 0x2030405, 'a getter again');
eq(asked, 2, 'asked each time');

delete DataView.prototype.getInt8;
eq(failed(() => read.signed(view, 0)), 'TypeError', 'taken away');
Object.prototype.getInt8 = at => 'further up ' + at;
eq(read.signed(view, 3), 'further up 3', 'found further up');
eq(read.signed(any({}), 4), 'further up 4', 'found by others too');
delete Object.prototype.getInt8;

DataView.prototype.setInt16 = (at, x) => { throw new TypeError('not allowed'); };
eq(failed(() => put(view, 0, 1)), 'TypeError', 'a write that throws');
eq(read.byte(view, 0), 1, 'nothing written');
