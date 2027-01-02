// texts that grow in variables closures read: what a closure has read stays as it was
const log = (...a) => console.log(...a.map(x => typeof x === 'string' && x.length > 60 ? `${x.length} ${x.slice(0, 12)}…${x.slice(-12)}` : x));
const kept = [];
const keep = x => { kept.push(x); return x; };
const shown = () => { log(kept.map(x => typeof x === 'string' ? x.length + x.slice(-3) : String(x)).join(' ')); kept.length = 0; };
// writes over memory that is free
const churn = n => { let k = 0; for (let i = 0; i < n; i++) k += ('#' + i + '-'.repeat(i & 63)).length; return k; };

// read between additions
const between = n => {
  let s = '';
  const get = () => s;
  for (let i = 0; i < n; i++) { s += 'ab' + i; if (i % 7 === 3) keep(get()); }
  return get();
};
log(between(40)); shown();

// by two closures, one of which adds to what it has read
const two = n => {
  let s = 'x';
  const get = () => s, more = () => { let t = s; t += '!'; t += '?'; return t; };
  for (let i = 0; i < n; i++) { s += i; if (i % 5 === 1) { keep(more()); keep(get()); keep(more()); } }
  return s;
};
log(two(30)); shown();

// a variable of each round has what another had
const rounds = n => {
  let s = '';
  const all = [], get = () => s;
  for (let i = 0; i < n; i++) { s += 'r' + i; const t = s; if (i % 4 === 0) all.push(() => t + '.' + get().length); }
  return all.map(f => f());
};
log(rounds(20).join(' '));

// two variables with the same text, one or both of them captured
const both = n => {
  let a = '', b = '';
  const get = () => a + '|' + b;
  for (let i = 0; i < n; i++) { a = b = b + i; if (i % 6 === 2) { keep(get()); a += '-'; keep(get()); } }
  return get();
};
log(both(24)); shown();
const swap = n => {
  let a = 'a', b = 'b', c = '';
  const get = () => a + '|' + b;
  for (let i = 0; i < n; i++) { c = a + i; a = b; b = c; if (i % 5 === 0) keep(get()); }
  return get() + '|' + c;
};
log(swap(20)); shown();
const taken = n => {
  let s = '', t = '';
  const get = () => s;
  for (let i = 0; i < n; i++) { t += 't' + i; if (i % 3 === 0) s = t; if (i % 5 === 0) keep(get()); }
  return get() + '|' + t;
};
log(taken(20)); shown();
const given = n => {
  let s = '';
  const get = () => s;
  for (let i = 0; i < n; i++) s += i;
  let t = s;
  for (let i = 0; i < n; i++) { t += '+'; if (i % 9 === 0) keep(get()); }
  s += '*';
  return get() + '|' + t;
};
log(given(20)); shown();
const goesOn = n => {
  let s = '';
  const get = () => s;
  for (let i = 0; i < n; i++) s += i;
  let t = s;
  for (let i = 0; i < n; i++) { t += '+'; if (i % 9 === 0) keep(get()); }
  return get() + '|' + t;
};
log(goesOn(20)); shown();
const byOther = n => {
  let s = '';
  const get = () => s;
  for (let i = 0; i < n; i++) { s += i; const t = s + '!'; keep(get()); s = t; if (i & 1) { const u = s + '?'; keep(get()); s = u; } }
  return get();
};
log(byOther(14)); shown();
const last = (n, k) => {
  let s = '';
  const get = () => s;
  for (let i = 0; i < n; i++) s += i;
  const t = s + k;
  return [ get(), t, get() + '.', s + k + 1, get() ].join(' ');
};
log(last(12, 7)); log(last(12, 'end'));

// one per round of a loop
const heads = n => {
  const all = [];
  for (let s = '', i = 0; i < n; s += 'h' + i, i++) all.push(() => s);
  return all.map(f => f());
};
log(heads(8).join(' '));
const heads2 = n => {
  const all = [];
  for (let s = '', get = () => s, i = 0; i < n; i++) { all.push(get); s += 'a' + i; all.push(() => s); for (let j = 0; j < 3; j++) s += j; }
  return all.map(f => f());
};
log(heads2(6).join(' '));
const yielding = function* (n) { for (let s = '', i = 0; i < n; i++, s += 'y' + i) yield () => s; };
log([ ...yielding(6) ].map(f => f()).join(' '));
const waiting = async n => {
  const all = [];
  for (let s = '', i = 0; i < n; i++, s += 'w' + i) { all.push(() => s); if (i & 1) await null; }
  return all.map(f => f());
};
waiting(6).then(l => log(l.join(' ')));
const bodies = n => {
  const all = [];
  let last = '';
  for (let i = 0; i < n; i++) {
    let s = last;
    for (let j = 0; j < 4; j++) s += j;
    all.push(() => s);
    last = s;
    s += '/';
  }
  return all.map(f => f());
};
log(bodies(6).join(' '));
const afresh = n => {
  let s = '';
  const get = () => s, out = [];
  for (let i = 0; i < n; i++) { s += i; if (s.length > 8) { out.push(s + ';'); keep(get()); s = ''; } }
  return out.join('') + s;
};
log(afresh(40)); shown();

// put into objects, lists and calls, returned
const put = n => {
  let s = '';
  const get = () => s, o = { s, list: [] }, f = x => { x += '!'; return x; };
  for (let i = 0; i < n; i++) { s += i; if (i % 4 === 0) { o.s = s; o.list.push(s); keep(f(s)); } if (i % 4 === 2) { o.s += '-'; keep(o.s); keep(get()); } }
  return o.list.concat(o.s, get());
};
log(put(16).join(' ')); shown();

// parameters, with a value when nothing is given
function param(n, s = '<') { const get = () => s; for (let i = 0; i < n; i++) { s += i; if (i % 5 === 0) keep(get()); } return get(); }
log(param(12)); log(param(12, 'given')); shown();

// something else than a text at first
const maybe = (n, s) => { const get = () => s; for (let i = 0; i < n; i++) { s += i % 3 ? 'm' : i + ':'; if (i % 4 === 1) keep(get()); } return get(); };
for (const x of [ '', 5, null, undefined, 1.5, true, [ 1, 2 ], { toString: () => 'o' } ]) log(maybe(12, x));
for (const x of JSON.parse('["a", 5, null, {"b": 1}, [1, 2], true]').concat(5n)) log(maybe(9, x));
shown();
const later = n => { let s = 0; const get = () => s; for (let i = 0; i < n; i++) { s += i > 5 ? 'x' : i; if (i & 1) keep(get()); } return get(); };
log(later(12)); shown();

// single characters, two bytes each from some place on, and itself
const chars = n => { let s = ''; const get = () => s; for (let i = 0; i < n; i++) { s += String.fromCharCode(i === 20 ? 0x3b1 : 97 + i % 26); if (i % 8 === 7) keep(get()); } return get(); };
log(chars(40)); shown();
const wide = n => { let s = 'ä€'; const get = () => s; for (let i = 0; i < n; i++) { s += i % 5 ? 'b' : '€' + i; if (i % 5 === 4) keep(get()); } return get(); };
log(wide(25)); shown();
const twice = n => { let s = 'ab'; const get = () => s; for (let i = 0; i < n; i++) { s += s; keep(get()); s += '.'; } return get().length; };
log(twice(6)); shown();

// what can't be added leaves nothing behind
const throwing = values => {
  let s = 'x';
  const get = () => s;
  const all = () => { for (const v of values) add(v); };
  const add = v => { s += '(' + v; };
  try { all(); } catch (e) { log(e.constructor.name, get()); }
  let read;
  try { (() => { let t = ''; read = () => t; for (let i = 0; i < values.length; i++) t += '[' + values[i]; })(); } catch (e) { log(e.constructor.name); }
  log(get(), read());
};
throwing([ 1, 'b', Symbol('q'), 'd' ]);
throwing([ 1, { toString() { throw new RangeError('no'); } } ]);
throwing([ 1, { toString() { return 'fine'; } }, null ]);

// the text is read while something is added to it
const during = n => {
  let s = '';
  const o = { toString: () => keep(s) + '' };
  for (let i = 0; i < n; i++) s += i % 4 === 3 ? '{' + (s.length > 6 ? 'long' : o) + '}' : i;
  return s;
};
log(during(12)); shown();
const called = n => {
  let s = '';
  const get = () => keep(s).length;
  for (let i = 0; i < n; i++) s += 'c' + (i % 3 === 0 ? get() : i);
  return s;
};
log(called(12)); shown();

// variables handlers read
const handled = (n, bad) => {
  let s = '', t = '';
  const get = () => s;
  for (let i = 0; i < n; i++) {
    s += 'x' + i;
    try { if (i % bad === 2) throw i; t = s; } catch (e) { keep(t + '~' + e); keep(get()); }
  }
  return t + '|' + get();
};
log(handled(14, 5)); shown();
const added = (n, bad) => {
  let s = '', t = '-';
  const get = () => s;
  for (let i = 0; i < n; i++) s += 'x' + i;
  try { t = s; if (n > bad) throw n; } catch (e) { for (let i = 0; i < 3; i++) t += '~'; keep(t); keep(get()); }
  return get() + '|' + t;
};
log(added(14, 5), added(4, 5)); shown();
const inside = (n, bad) => {
  let s = '';
  const get = () => s;
  try { for (let i = 0; i < n; i++) { s += 'x' + i; if (i === bad) throw i; } } catch (e) { keep(get()); s += '~' + e; keep(get()); }
  s += '.';
  return get();
};
log(inside(9, 20), inside(9, 6)); shown();

// several at the same time, more than are remembered as growing
const many = n => {
  let a = '', b = '', c = '', d = '', e = '', f = '', g = '', h = '', i = '', j = '';
  const get = () => [ a, b, c, d, e, f, g, h, i, j ];
  for (let k = 0; k < n; k++) { a += k; b += 'b'; c += k & 3; d += 'dd'; e += k; f += 'f' + k; g += 'g'; h += k; i += 'i'; j += '' + k + k; if (k % 9 === 4) get().forEach(keep); }
  return get().map(x => x.length).join(' ');
};
log(many(30)); shown();

// each call has its own
const nested = (n, depth) => {
  let s = depth + ':';
  const get = () => s;
  for (let i = 0; i < n; i++) { s += i; if (depth && i === 2) s += '<' + nested(n, depth - 1) + '>'; }
  return keep(get());
};
log(nested(5, 3)); shown();

// taken for a text because of charCodeAt, goes on without knowing it where l ends
const known = (s, n, l) => {
  const get = () => s;
  let h = 0;
  for (let i = 0; i < 2; i++) h = h * 31 + s.charCodeAt(i) | 0;
  for (let i = 0; i < n; i++) s += i;
  for (let i = 0; i < 6; i++) h += l[i];
  return [ s, h, get ];
};
const more = (t, n) => { const get = () => t; for (let i = 0; i < n; i++) t += '~'; return get(); };
for (const s of JSON.parse('["abc", "", "012345678901234567890123456789"]')) for (const l of [ [ 1, 2, 3, 4, 5, 6 ], [ 1, 2, 3 ] ]) for (const n of [ 0, 1, 12 ]) {
  const [ t, h, get ] = known(s, n, l), u = more(t, 3);
  log(t, h, u, get());
}
log(known({ charCodeAt: i => i, toString: () => 'o' }, 3, [ 1, 2 ]).slice(0, 2).join());

// long ones: memory is used again, everything read before stays
const long = (n, each) => {
  let s = '';
  const get = () => s, seen = [];
  for (let i = 0; i < n; i++) { s += 'line ' + i + '\n'; if (i % each === 0) { seen.push(get()); churn(40); } }
  const all = get();
  let bad = 0;
  for (const x of seen) if (!all.startsWith(x) || x.at(-1) !== '\n') bad++;
  return `${all.length} ${seen.length} ${bad}`;
};
log(long(20000, 1000)); log(long(3000, 7));

// takes time for what is added, not for all there is
const fast = (n, x) => {
  let s = x, k = 0;
  const get = () => s.length;
  for (let i = 0; i < n; i++) { s += 'abc'; if (i % 100 === 0) k += get(); }
  return s.length + k;
};
log(fast(100000, ''), fast(100000, 'x'));
