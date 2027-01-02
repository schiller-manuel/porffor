// objects whose layout is only known at runtime: keys are copied with what is around them, what a call gives in blocks
// of 16 bytes. checked by parsing first, and against the same steps in plain javascript where user code runs in between
const check = (name, got, want) => {
  if (got !== want) throw new Error(`${name}: got ${got}, expected ${want}`);
};
const wide = s => ('\u2713' + s).slice(1); // two bytes per character
const letters = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';

// keys of every length with something in every place, and every kind of value behind them
const values = [ '1', '-20', '0.5', '1e+21', 'true', 'false', 'null', '""', '"text"', '"exactly sixteen!"', '"a \\" and a \\\\ in more than sixteen"', '"\u2713"', '{}', '[]', '{"in":1}', '[1,2]', '[[],{}]', '99999999', '100000000', '-0.25' ];
let turn = 0;
const spaced = (v, gap, indent = '\n') => {
  if (typeof v !== 'object' || v === null) return JSON.stringify(v);
  const inside = indent + gap, list = Array.isArray(v) ? v.map(x => spaced(x, gap, inside)) : Object.keys(v).map(k => JSON.stringify(k) + ': ' + spaced(v[k], gap, inside));
  const [ open, close ] = Array.isArray(v) ? '[]' : '{}';
  return list.length ? open + inside + list.join(',' + inside) + indent + close : open + close;
};
const round = (name, text) => {
  const v = JSON.parse(text);
  check(name, JSON.stringify(v), text);
  if (turn % 7 === 0) for (const gap of [ '  ', '\t', '0123456789' ]) check(name + ', spaced', JSON.stringify(v, null, gap), spaced(v, gap));
};
for (let n = 0; n < 40; n++) for (const c of [ '', '"', '\\', '\n', '\x7f', '\xe9', '\u2713' ])
  for (let at = 0; at <= (c ? n : 0); at += n < 26 || n > 29 ? 5 : 1) {
    const key = letters.slice(0, at) + c + letters.slice(at, n), k = JSON.stringify(key), value = values[turn++ % values.length], next = values[turn % values.length];
    round(`key ${k}`, `{${k}:${value}}`);
    round(`key ${k} between others`, `{"${n}":${next},"before":${value},${k}:${value},"after":${next}}`);
    const o = {};
    o[wide(key)] = JSON.parse(value);
    check(`wide key ${k}`, JSON.stringify(o), `{${k}:${value}}`);
  }

// members without a text at every place
const nothing = [ undefined, () => 1, Symbol('s') ];
for (let n = 0; n < 6; n++) for (let set = 0; set < 1 << n; set++) for (const gap of [ '', ' ' ]) {
  const o = {}, l = [], want = [], all = [];
  for (let i = 0; i < n; i++) {
    const has = set >> i & 1, v = has ? values[(set + i) % values.length] : 'null';
    o['key' + i] = l[i] = has ? JSON.parse(v) : nothing[(set + i) % 3];
    if (has) want.push(`"key${i}":${gap}${gap ? spaced(o['key' + i], gap, '\n ') : v}`);
    all.push(gap ? spaced(has ? o['key' + i] : null, gap, '\n ') : v);
  }
  const between = gap ? ',\n ' : ',', open = gap ? '\n ' : '', close = gap ? '\n' : '';
  check('some without text', JSON.stringify(o, null, gap), want.length ? `{${open}${want.join(between)}${close}}` : '{}');
  check('some without text in a list', JSON.stringify(l, null, gap), n ? `[${open}${all.join(between)}${close}]` : '[]');
}

// a call gives texts of every length. they stay what they are when others follow, and are found as keys
const kept = [], sizes = new Map();
for (let i = 0; i < 3; i++) for (let n = 0; n < 300; n++) {
  const inside = (letters.repeat(5)).slice(i, n + i), text = JSON.stringify(JSON.parse(i === 0 ? `"${inside}"` : i === 1 ? `["${inside}"]` : `{"${inside}":${n}}`));
  kept.push(text);
  sizes.set(text, n);
}
for (let i = 0; i < 3; i++) for (let n = 0; n < 300; n++) {
  const inside = (letters.repeat(5)).slice(i, n + i), text = kept[i * 300 + n];
  check('length', text, i === 0 ? `"${inside}"` : i === 1 ? `["${inside}"]` : `{"${inside}":${n}}`);
  check('as a key', sizes.get(text), n);
  check('with more behind it', text + text.length, `${text}${n + [ 2, 4, 5 + String(n).length ][i]}`);
}

// circles: from every depth to everything above it. the same object twice is none
const chain = (n, kind) => {
  const all = [];
  for (let i = 0; i < n; i++) {
    const o = kind === 0 || (kind === 2 && i % 2) ? { v: i, next: null } : [ i, null ];
    if (i) { if (Array.isArray(all[i - 1])) all[i - 1][1] = o; else all[i - 1].next = o; }
    all.push(o);
  }
  return all;
};
for (let kind = 0; kind < 3; kind++) for (const n of [ 1, 2, 3, 4, 5, 7, 8, 9, 15, 16, 17, 33, 70 ]) for (const gap of [ '', ' ' ]) {
  const all = chain(n, kind), last = all[n - 1], text = JSON.stringify(all[0]);
  for (const to of all) {
    if (Array.isArray(last)) last[1] = to; else last.next = to;
    let e = null;
    try { JSON.stringify(all[0], null, gap); } catch (x) { e = x; }
    check('a circle', e instanceof TypeError, true);
  }
  const twice = { is: [] };
  if (Array.isArray(last)) last[1] = twice; else last.next = twice;
  check('no circle', JSON.stringify([ all[0], twice, twice, all[0] ]), `[${[ all[0], twice, twice, all[0] ].map(x => x === twice ? '{"is":[]}' : JSON.stringify(x)).join()}]`);
  check('no more', JSON.stringify(all[0]).length, text.length - 4 + 9);
}

// a call inside another one, after texts of every length
for (let n = 0; n < 150; n++) {
  const inside = letters.repeat(3).slice(0, n), o = JSON.parse(`{"a":"${inside}","b":{"c":[1]},"d":2}`);
  o.b.c.push({ toJSON() { return JSON.stringify({ [inside]: JSON.stringify([ inside ]), n }); } });
  check('inside', JSON.stringify(o), `{"a":"${inside}","b":{"c":[1,${JSON.stringify(`{"${inside}":"[\\"${inside}\\"]","n":${n}}`)}]},"d":2}`);
}

// user code deep inside that changes one of the objects around it. nothing before it changes, what follows does
const change = [
  o => { o.z = 'new'; }, o => { delete o.c; }, o => { o.c = [ 'other' ]; }, o => { o.c = undefined; }, o => { delete o.a; }, o => { delete o.c; o.c = 'last'; },
  o => { Object.defineProperty(o, 'c', { get() { return 'got'; } }); }, o => { Object.defineProperty(o, 'c', { enumerable: false }); },
  o => { for (let i = 0; i < 70; i++) o['more' + i] = i; delete o.d; }, o => { o.b = null; }
];
const wants = [ '{"v":1},"d":0.5', '"d":0.5', '["other"],"d":0.5', '"d":0.5', '{"v":1},"d":0.5', '"last","d":0.5', '"got","d":0.5', '{"v":1},"d":0.5', '{"v":1}', '{"v":1},"d":0.5' ];
for (let depth = 1; depth < 6; depth++) for (let at = 0; at < depth; at++) for (let how = 0; how < change.length; how++) {
  const all = [];
  for (let i = 0; i < depth; i++) {
    all.push(JSON.parse('{"a":"x","b":null,"c":{"v":1},"d":0.5}'));
    if (i) all[i - 1].b = i % 2 ? all[i] : [ i, all[i], 'after' ];
  }
  all[depth - 1].b = { toJSON() { change[how](all[at]); return 'end'; } };
  let want = '"end"';
  for (let i = depth - 1; i >= 0; i--) {
    const rest = i === at ? wants[how] : '{"v":1},"d":0.5';
    want = `{"a":"x","b":${want},${rest[0] === '"' && rest[1] === 'd' ? '' : '"c":'}${rest}}`;
    if (i && i % 2 === 0) want = `[${i},${want},"after"]`;
  }
  check(`changed ${how} at ${at} of ${depth}`, JSON.stringify(all[0]), want);
}

// after an error in a call with more to it, a plain one is plain
const thrower = { a: [ { toJSON() { throw new RangeError('no'); } } ] }, after = JSON.parse('{"a":[1],"b":{"c":2}}');
for (const args of [ [], [ null, 2 ], [ [ 'a' ] ], [ [ 'a' ], '--' ], [ (k, v) => v, 3 ] ]) {
  let e = null;
  try { JSON.stringify(thrower, ...args); } catch (x) { e = x; }
  check('error', e instanceof RangeError, true);
  check('after an error', JSON.stringify(after), '{"a":[1],"b":{"c":2}}');
}

console.log('ok');
