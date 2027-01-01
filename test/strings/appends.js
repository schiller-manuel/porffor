// texts that grow by +=: pieces of every length and kind, many at once, held in between
// nothing appended to nothing, before anything else is
{
  const empties = [ '', 'abc'.slice(1, 1), 'x'.repeat(0), [].join(), String.fromCharCode(), JSON.parse('""'), 'a,b'.split(',b')[1], 'a'.replace('a', ''), ' '.trim(), Object.keys({ '': 1 })[0], 'ж'.slice(1), 'жa'.replace('жa', '') ];
  const missing = o => o.missing;
  for (const start of empties) {
    let s = start;
    for (const e of empties) s += e;
    if (s !== '' || s.length !== 0 || missing({}) !== undefined || missing({ a: 1 }) !== void 0 || [][3] !== undefined) throw new Error('nothing appended to nothing');
  }
}

const same = (got, expected, what) => {
  if (got === expected && got.length === expected.length) return;
  let i = 0;
  while (i < expected.length && got[i] === expected[i]) i++;
  throw new Error(what + ': length ' + got.length + ' (' + expected.length + '), differs at ' + i);
};
const letters = Array.from({ length: 700 }, (_, i) => String.fromCharCode(33 + i * 7 % 90)).join('');
const wide = Array.from({ length: 700 }, (_, i) => String.fromCharCode(0x3b1 + i * 5 % 300)).join('');

// functions called with values of unknown types
const grow = {
  twice(a, b) { let s = a; s += b; s += b; return s; },
  each(a, list) { let s = a; for (const x of list) s += x; return s; },
  fromEmpty(a, list) { let s = ''; s += a; for (let i = 0; i < list.length; i++) s += list[i]; return s; },
  itself(a, b) { let s = a; s += b; s += s; s += b; return s; },
  held(a, list) { let s = a; const all = []; for (const x of list) { s += x; all.push(s); } return all; },
  props(a, list) { const o = { s: a }; for (const x of list) o.s += x; return o.s; },
  slots(a, list) { const o = [ a ]; for (const x of list) o[0] += x; return o[0]; },
  closed(a, list) { let s = a; const add = x => { s += x; }; for (const x of list) add(x); return s; }
};
const call = (name, a, b) => grow[name](a, b);

// a start of every length, a piece of every length
for (const la of [ 0, 1, 2, 3, 7, 8, 9, 15, 16, 17, 31, 32, 33, 60, 113, 114, 115, 116, 117, 118, 127, 128, 129, 250, 251, 252, 253, 254, 300 ])
  for (let lb = 0; lb < 270; lb += lb < 40 ? 1 : lb > 245 ? 1 : 13) {
    const what = 'lengths ' + la + ' and ' + lb;
    const a = letters.slice(0, la), b = letters.slice(100, 100 + lb);
    same(call('twice', a, b), [ a, b, b ].join(''), what);
    same(call('itself', a, b), [ a, b, a, b, b ].join(''), what + ', itself');
    if (la < 20 || lb < 20) {
      const wa = wide.slice(0, la), wb = wide.slice(100, 100 + lb);
      same(call('twice', wa, wb), [ wa, wb, wb ].join(''), what + ', wide');
      same(call('twice', a, wb), [ a, wb, wb ].join(''), what + ', wide piece');
      same(call('twice', wa, b), [ wa, b, b ].join(''), what + ', wide start');
      same(call('itself', wa, b), [ wa, b, wa, b, b ].join(''), what + ', wide itself');
    }
  }

// many pieces of one length
for (const n of [ 1, 2, 3, 4, 5, 7, 8, 9, 12, 16, 17, 24, 33, 63, 64, 65, 120, 251, 252, 253 ]) {
  const list = Array.from({ length: 40 }, (_, i) => letters.slice(i * 3, i * 3 + n));
  const mixed = list.map((x, i) => i % 7 === 3 ? wide.slice(i, i + n) : x), late = list.map((x, i) => i === 31 ? 'ş' : x);
  for (const name of [ 'each', 'fromEmpty', 'props', 'slots', 'closed' ]) {
    same(call(name, '', list), list.join(''), name + ' ' + n);
    same(call(name, 'start ', list), [ 'start ', ...list ].join(''), name + ' ' + n + ' with a start');
    same(call(name, '', mixed), mixed.join(''), name + ' ' + n + ' mixed');
    same(call(name, 'ä', late), [ 'ä', ...late ].join(''), name + ' ' + n + ' wide at the end');
  }
  const all = call('held', '', list);
  all.forEach((x, i) => same(x, list.slice(0, i + 1).join(''), 'held ' + n + ' at ' + i));
}

// all kinds of values
{
  const list = [ 0, 7, 10, 99, 12345, 4294967295, 4294967296, 2 ** 53, 1e21, -1, -0, 0.5, 1.25e-7, NaN, Infinity, true, false, null, undefined, 12n, -5n, '', 'x', 'ж', [ 1, [ 2, 3 ] ], { toString: () => 'object' }, { valueOf: () => 42 }, 100 ];
  for (const name of [ 'each', 'fromEmpty', 'props', 'slots', 'closed' ]) {
    same(call(name, '>', list), [ '>', ...list.map(x => x != null && typeof x === 'object' && !Array.isArray(x) ? String(x.valueOf() === 42 ? 42 : x) : String(x)) ].join(''), name + ' of all kinds');
    const numbers = Array.from({ length: 300 }, (_, i) => i * i * i);
    same(call(name, '', [ 'n', ...numbers ]), [ 'n', ...numbers ].join(''), name + ' of numbers');
  }
  if (call('each', 1, [ 2, 3 ]) !== 6 || call('each', 1, [ 2, '3', 4 ]) !== '334') throw new Error('numbers first');
  let caught = 0;
  try { call('each', 'a', [ Symbol('s') ]); } catch (e) { caught += e instanceof TypeError ? 1 : 10; }
  if (caught !== 1) throw new Error('symbol');
}

// more than a few at once, in turns and inside of each other
for (const count of [ 2, 7, 8, 9, 12, 20 ]) {
  const texts = Array.from({ length: count }, () => ''), parts = texts.map(() => []);
  for (let round = 0; round < 60; round++)
    for (let i = 0; i < count; i++) {
      const piece = letters.slice(round + i, round + i + 1 + (round * i) % 12);
      texts[i] += piece;
      parts[i].push(piece);
      if ((round + i) % 11 === 5) parts[i] = [ texts[i] ];
    }
  texts.forEach((x, i) => same(x, parts[i].join(''), count + ' at once, ' + i));
}
const nested = (depth, width) => {
  let s = '(' + depth;
  if (depth > 0) for (let i = 0; i < width; i++) { s += ' '; s += nested(depth - 1, width); s += ','; }
  s += ')';
  return s;
};
const nestedParts = (depth, width, out) => {
  out.push('(', String(depth));
  if (depth > 0) for (let i = 0; i < width; i++) { out.push(' '); nestedParts(depth - 1, width, out); out.push(','); }
  out.push(')');
  return out;
};
same(nested(12, 1), nestedParts(12, 1, []).join(''), 'nested deep');
same(nested(5, 3), nestedParts(5, 3, []).join(''), 'nested wide');

// two names for one text, another one after it was read
{
  let a = 'one';
  a += ' two';
  let b = a;
  a += ' three';
  b += ' four';
  a += '!';
  b += '?';
  const c = { a, b };
  a += 1;
  b += 2;
  same([ a, b, c.a, c.b ].join('|'), 'one two three!1|one two four?2|one two three!|one two four?', 'two names');
  const keys = {};
  let k = '';
  for (let i = 0; i < 30; i++) { k += 'k'; keys[k] = i; }
  same(Object.keys(keys).map(x => x.length + keys[x]).join(), Array.from({ length: 30 }, (_, i) => i * 2 + 1).join(), 'as keys');
}

// garbage in between
{
  let s = '', all = [], junk = [];
  for (let i = 0; i < 30000; i++) {
    const piece = letters[i % 700];
    s += piece;
    all.push(piece);
    if (i % 3 === 0) junk = [ i, junk.length, { s: i } ];
    if (i % 5000 === 4999) same(s, all.join(''), 'after ' + i);
  }
}
console.log('ok');
