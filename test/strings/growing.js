// texts that grow in local variables of typed functions, and texts put together from numbers and texts
const none = String(Date.now()).slice(99);
const eq = (a, b, what) => { if (a !== b) throw new Error(`${what}: ${JSON.stringify(a)} instead of ${JSON.stringify(b)}`); };
let trash;
const junk = () => { const l = []; for (let i = 0; i < 200; i++) l.push('junk ' + i + ' '.repeat(i)); trash = l; };
const upTo = (n, f) => Array.from({ length: n }, (_, i) => f(i)).join('');

// what was handed out stays as it was
{
  const plain = n => { let s = none + ''; for (let i = 0; i < n; i++) s += 'ab'; return s; };
  for (const n of [ 0, 1, 7, 8, 9, 100, 3000 ]) eq(plain(n), 'ab'.repeat(n), 'plain ' + n);

  const kept = n => { const all = []; let s = none + ''; for (let i = 0; i < n; i++) { s += i; if (i % 3 === 0) all.push(s); if (i % 40 === 0) junk(); } all.push(s); return all; };
  kept(200).forEach((x, i) => eq(x, upTo(Math.min(i * 3 + 1, 200), k => k), 'kept ' + i));

  const branch = (n, c) => { let s = none + '', out = ''; for (let i = 0; i < n; i++) { const t = s + 'a'; let u = c ? t : 'z'; for (let k = 0; k < 3; k++) u += 'b'; out += t + '|' + u + ';'; s = t; } return out; };
  eq(branch(3, true), 'a|abbb;aa|aabbb;aaa|aaabbb;', 'two that go on from one');
  eq(branch(3, false), 'a|zbbb;aa|zbbb;aaa|zbbb;', 'one goes on, one starts anew');

  const swap = n => { let a = none + 'a', b = none + 'b'; for (let i = 0; i < n; i++) { a += '1'; b += '2'; const t = a; a = b; b = t; } return a + ' ' + b; };
  eq(swap(5), 'b21212 a12121', 'swapped');

  const both = n => { let a = none + 'a', b = a; for (let i = 0; i < n; i++) { a += '1'; b += '2'; if (i === 2) b = a; } return a + ' ' + b; };
  eq(both(5), 'a11111 a11122', 'one becomes the other');

  const last = n => { let s = none + '', before = '', out = ''; for (let i = 0; i < n; i++) { before = s; s += i; out += before + ','; } return out; };
  eq(last(5), ',0,01,012,0123,', 'the one before');
}

// the text itself on the right side
{
  const twice = n => { let s = none + 'x'; for (let i = 0; i < n; i++) s += s; return s; };
  eq(twice(12), 'x'.repeat(4096), 'doubled');
  const inner = n => { let s = none + ''; for (let i = 0; i < n; i++) s += (s += 'x') + '.'; return s; };
  eq(inner(3), 'x.'.repeat(7), 'appended while it is appended to');
  const pushed = n => { const all = []; let s = none + ''; for (let i = 0; i < n; i++) s += (all.push(s), i); return all.join() + ' ' + s; };
  eq(pushed(4), ',0,01,012 0123', 'handed out on the right side');
  const before = n => { let s = none + 'x'; for (let i = 0; i < n; i++) { s = i + s; s = `${s}.`; s += s.length; } return s; };
  eq(before(3), '210x.3.6.9', 'in front and behind');
}

// blocks that throw
{
  const boom = i => { if (i % 5 === 4) throw new Error('at ' + i); return i; };
  const inside = n => { let s = none + ''; for (let i = 0; i < n; i++) { try { s += '['; s += boom(i); s += ']'; } catch (e) { s += e.message; } finally { s += ';'; } } return s; };
  eq(inside(7), '[0];[1];[2];[3];[at 4;[5];[6];', 'try in a loop');
  const around = n => { let s = none + '>'; const all = []; try { for (let i = 0; i < 9; i++) { s += 'ab'; all.push(s); s += boom(i + n); } } catch (e) { all.push(s); s += '!'; } return all.join() + ' ' + s; };
  eq(around(2), '>ab,>ab2ab,>ab2ab3ab,>ab2ab3ab >ab2ab3ab!', 'a loop in try');
  const reset = n => { let s = none + '', old = ''; for (let i = 0; i < n; i++) { try { s += 'x' + i; boom(i); } catch { old = s; s = 'new'; } s += '.'; } return old + ' ' + s; };
  eq(reset(7), 'x0.x1.x2.x3.x4 new.x5.x6.', 'given up in catch');
  const held = n => { let s = none + '', t = ''; for (let i = 0; i < n; i++) { try { s += i; t = s; s += boom(i); } catch { s = t + '-'; } } return s + ' ' + t; };
  eq(held(6), '001122334-55 001122334-5', 'two in try');
  const right = n => { let s = none + ''; for (let i = 0; i < n; i++) { try { s += (s = '<' + s, boom(i)); } catch { s += '?'; } } return s; };
  eq(right(6), '<0123?5', 'written on the right side');
}

// looked at in between
{
  const looks = n => {
    let s = none + '', out = 0;
    for (let i = 0; i < n; i++) {
      s += i % 10;
      if (s.charCodeAt(s.length - 1) !== 48 + i % 10 || s[s.length - 1] !== String(i % 10) || !s.endsWith(String(i % 10))) return 'the end at ' + i;
      if (s.indexOf('9') !== (i < 9 ? -1 : 9) || s.at(0) !== '0' || s.includes('01') !== i > 0) return 'found at ' + i;
      s += s.charAt(0) + s[i];
      out += s.length;
      s = s.slice(0, i + 1);
    }
    return out + s;
  };
  eq(looks(25), '375' + '0123456789'.repeat(3).slice(0, 25), 'charCodeAt, endsWith, indexOf');
  const closed = n => { let s = none + ''; const add = x => { s += x; if (s.endsWith('4')) s += '!'; }, get = () => s; const all = []; for (let i = 0; i < n; i++) { add(i); if (i % 2) all.push(get()); } return all.join(); };
  eq(closed(6), '01,0123,01234!5', 'a variable of closures');
}

// two-byte texts, late and early
{
  const late = (n, x, at) => { const all = []; let s = none + ''; for (let i = 0; i < n; i++) { s += i === at ? x : 'ab'; if (i % 4 === 1) all.push(s); } all.push(s); return all; };
  for (const at of [ 0, 1, 5, 30, 99 ]) for (const x of [ 'ж', '€uro', 'é' ]) {
    const list = Array.from({ length: 40 }, (_, i) => i === at ? x : 'ab');
    late(40, x, at).forEach((s, i, all) => eq(s, list.slice(0, i === all.length - 1 ? 40 : i * 4 + 2).join(''), `${x} at ${at}`));
  }
  const wide = n => { let s = none + '€'; for (let i = 0; i < n; i++) s = `${s}${i}<${i / 4}>é`; return s; };
  eq(wide(3), '€0<0>é1<0.25>é2<0.5>é', 'numbers in a two-byte text');
}

// numbers and all other values
{
  const ints = [ 0, 1, 9, 10, 99, 100, 12345, 2147483647, -1, -10, -2147483648 ], all = [ ...ints, -0, NaN, Infinity, -Infinity, 0.1, -1.5, 1e21, 1.25e-7, 4294967296, 2 ** 53, 123456789.125 ];
  const sum = list => { let s = none + ''; for (let i = 0; i < list.length; i++) s += list[i] + ','; return s; };
  const text = list => { let s = none + ''; for (let i = 0; i < list.length; i++) s = `${s}${list[i]}, ${list[i] * 0.5} of ${i}; `; return s; };
  const one = x => `<${x}>`, two = (x, y) => `${x}${y}`, long = (x, y) => `<li class="a long constant text" id="${x}">${y | 0}</li>${x}`;
  eq(sum(ints), ints.join() + ',', 'integers');
  eq(sum(all), all.join() + ',', 'numbers');
  eq(text(all), all.map((x, i) => [ x, ', ', x * 0.5, ' of ', i, '; ' ].join('')).join(''), 'numbers in templates');
  for (const x of all) eq(one(x) + two(x, x) + long(x, x), [ '<', x, '>', x, x, '<li class="a long constant text" id="', x, '">', x | 0, '</li>', x ].join(''), 'one number');
  const of = (a, b, c) => { let s = none + ''; for (let i = 0; i < 2; i++) s += `${a} ${b}${c}` + a; return s; };
  eq(of(undefined, null, true), 'undefined nulltrueundefinedundefined nulltrueundefined', 'undefined, null, true');
  eq(of('', '', ''), '  ', 'nothing');
  eq(of([ 1, [ 2 ] ], 5n, { toString: () => 'o', valueOf: () => 'v' }), '1,2 5o1,21,2 5o1,2', 'objects');
  const order = [], told = x => ({ toString: () => (order.push(x), x), valueOf: () => (order.push(x + '!'), x) });
  eq(`${told('a')}${told('b')}` + told('c') + order.join(), 'abca,b,c!', 'asked in this order');
  let thrown = 0;
  try { of('x', Symbol('y'), 1); } catch (e) { thrown = e instanceof TypeError ? 1 : 2; }
  eq(thrown, 1, 'a symbol');
}

// something is added between reading a text and looking at it
{
  const between = k => {
    let s = none + 'ab';
    const o = { get n() { s += 'cd'; return k; }, valueOf() { s += 'ef'; return 5; } }, all = [];
    for (let i = 0; i < k; i++) s += 'g';
    all.push(s.charCodeAt(o.n + 2), s.length, s.charCodeAt(o * 1 + k), s.length, s.at(-(o.n - k + 1)), s.endsWith('d' + (o.n - k)), s.indexOf('cd', 0 * o + 9), s[s.length - 1 + 0 * o]);
    return all.join();
  };
  eq(between(3), 'NaN,7,NaN,9,f,false,9,f', 'by a getter and valueOf');
}

// read once more before the sum is stored
{
  const tried = n => { const all = []; let s = none + ''; for (let i = 0; i < n; i++) { try { s += 'ab'; const sum = s + i, old = s; s = sum; all.push(old); } catch { s = ''; } } return all.join() + ' ' + s; };
  eq(tried(4), 'ab,ab0ab,ab0ab1ab,ab0ab1ab2ab ab0ab1ab2ab3', 'in try');
  const around = n => { const all = []; let s = none + '', t = ''; try { for (let i = 0; i < n; i++) { s += 'ab'; const sum = s + i; t = s; s = sum; all.push(t); t += '-'; } } finally { return all.join() + ' ' + s + ' ' + t; } };
  eq(around(3), 'ab,ab0ab,ab0ab1ab ab0ab1ab2 ab0ab1ab-', 'try around a loop');
  const steps = function* (n) { let s = none + ''; for (let i = 0; i < n; i++) { s += 'ab'; const sum = s + i, old = s; yield old; s = sum; yield old; } return s; };
  eq([ ...steps(2) ].join(), 'ab,ab,ab0ab,ab0ab', 'in a generator');
}

// a larger sum reads its parts when it is made, none of them can have grown until then
{
  const size = s => s.length + ',';
  const first = n => { let s = none + ''; for (let i = 0; i < n; i++) s = (s + 'x') + size(s + 'zz'); return s; };
  eq(first(9), 'x2,x5,x8,x11,x15,x19,x23,x27,x31,', 'given to a function');
  const set = n => { let s = none + ''; for (let i = 0; i < n; i++) s = (s + 'x') + (s = s + 'zz', i) + s; return s; };
  eq(set(4), 'x0zzx1x0zzzzx2x0zzx1x0zzzzzzx3x0zzx1x0zzzzx2x0zzx1x0zzzzzzzz', 'written');
  const two = n => { let s = none + '', t = ''; for (let i = 0; i < n; i++) t = (s + '<') + (s += i) + t.length + (s + '>') + (s += '.'); return t; };
  eq(two(5), '0.1.2.3.<0.1.2.3.4320.1.2.3.4>0.1.2.3.4.', 'another one');
}

// a function that has to leave its fast version while a text grows
{
  const leave = list => { const all = []; let s = none + ''; for (let i = 0; i < list.length; i++) { s += list[i] * 2; s += ';'; all.push(s); s += list[i + 1] & 1; } return all.join() + s; };
  eq(leave([ 1, 2, 3 ]), '2;,2;04;,2;04;16;2;04;16;0', 'integers');
  eq(leave([ 1, 2.5, 3, 1e10, -0 ]), leave1([ 1, 2.5, 3, 1e10, -0 ]), 'other numbers');
  function leave1(list) { const all = [], s = []; list.forEach((x, i) => { s.push(x * 2, ';'); all.push(s.join('')); s.push(list[i + 1] & 1); }); return all.join() + s.join(''); }
}

// numbers until something else is added
{
  const any = JSON.parse('[3,"t",2.5,null,"uv",true,"",{"a":1},[1,2]]'), either = [ 1, 'x' + none, 2.5, '' ];
  const counted = (n, x) => { let s = any[n] + either[n & 3]; for (let i = 0; i < 3; i++) if (typeof s === 'string') s += any[n]; else s += 1.5; s += either[1]; const sum = s + x; s = sum; return s; };
  eq(any.map((_, n) => counted(n, n)).join(), '8.5x0,txtttx1,9.5x2,nullnullnullnullx3,uv1uvuvuvx4,truextruetruetruex5,2.5x6,[object Object][object Object][object Object][object Object]x7,1,211,21,21,2x8', 'known to be one in a branch');
  const both = (n, k) => { let s = 0; const all = []; for (let i = 0; i < n; i++) { s += either[i & 3]; if (i % 3 === 1) all.push(s); s += any[(i + k) % 9]; } return all.join() + ' ' + s; };
  eq(both(4, 0), '4x 4xt2.52.5null', 'added to in two ways');
  eq(both(8, 5), '2x,2x2.5[object Object]1,21,2x2.5[object Object]1,213xt2.52.5 2x2.5[object Object]1,213xt2.52.5null', 'and the other way round');
}

// added to an empty one, in an array and in an object
{
  const stored = (p, n) => { const list = [ '', p, 1 ], o = { s: p }; let s = String(n); for (const c of s + 'xy') { s += c; list[1] += s; o.s += s; list[n & 1] += s; } return list.join() + ' ' + o.s; };
  eq(stored(none, 12 + none.length), '12112121212x1212xy,12112121212x1212xy,1 12112121212x1212xy', 'what others have stays as it was');
}

// what is added to later is made with room, and with the last addition as long as it has to be
{
  const long = 'l'.repeat(90) + none, texts = [ 'one' + none, '', 'жé' + none, long, 'two' + none, 'é' + none ];
  const item = (x, k) => { let s = '<' + x + '>'; if (k & 1) s += k; if (k & 2) s += ' ' + x; s += '</' + k + '>'; return s; };
  const items = texts.flatMap(x => [ 0, 1, 2, 3 ].map(k => item(x, k)));
  junk();
  eq(items.join(), texts.flatMap(x => [ 0, 1, 2, 3 ].map(k => [ '<', x, '>', k & 1 ? k : '', k & 2 ? ' ' : '', k & 2 ? x : '', '</', k, '>' ].join(''))).join(), 'some of it left out');

  const ends = (x, y) => { let s = x + '|'; for (let i = 0; i < 2; i++) s += '-'; s += y + long; return s; };
  const ended = [ 'ж', 'b' ].flatMap(x => texts.map(y => ends(x + none, y)));
  eq(ended.join(), [ 'ж', 'b' ].flatMap(x => texts.map(y => [ x, '|--', y, long ].join(''))).join(), 'its end needs more');

  const lists = n => { let out = none + ''; for (let i = 0; i < n; i++) { let s = '[' + i; for (let k = 0; k < i; k++) s += ',' + texts[k % 6]; s += ']'; out += s; } return out; };
  eq(lists(20), upTo(20, i => '[' + i + upTo(i, k => ',' + texts[k % 6]) + ']'), 'a loop in a loop');

  const first = n => { const all = []; for (let i = 0; i < n; i++) { let s = none + ''; for (let k = i; k < i + 3; k++) s += texts[k % 6]; all.push(s); } return all; };
  first(12).forEach((x, i) => eq(x, upTo(3, k => texts[(i + k) % 6]), 'begins as another one ' + i));
  eq(texts.join(), [ 'one', '', 'жé', long, 'two', 'é' ].join(), 'the others stay as they were');

  const two = n => { let out = none + ''; for (let i = 0; i < n; i++) { let a = none + 'a' + i, b = none + ''; b += a; a += '1'; b += '2'; a += '3'; out += a + b; } return out; };
  eq(two(3), 'a013a02a113a12a213a22', 'one begins as the other');

  const looked = n => { let out = none + ''; for (let i = 0; i < n; i++) { let s = i + ':' + (i + .5); if (s.length > 3 && s.endsWith('5')) s += s.charAt(0); if (i % 3 === 1) { out += s; continue; } s += texts[i % 6]; s += s.length; out += s; } return out; };
  eq(looked(8), upTo(8, i => { const s = `${i}:${i + .5}${i}`; return i % 3 === 1 ? s : s + texts[i % 6] + (s.length + texts[i % 6].length); }), 'looked at in between');

  const held = n => { const all = []; for (let i = 0; i < n; i++) { let s = '(' + i; const t = s; for (let k = 0; k < 2; k++) s += k; all.push(t, s); s += ')'; all.push(s); } return all.join(); };
  eq(held(2), '(0,(001,(001),(1,(101,(101)', 'its start is handed out');

  const tries = n => { let out = none + ''; for (let i = 0; i < n; i++) { let s = '{' + i; try { s += texts[i % 6]; if (i % 4 === 3) throw 'x'; s += '-'; } catch (e) { s += e; } s += '}'; out += s; } return out; };
  eq(tries(6), `{0one-}{1-}{2жé-}{3${long}x}{4two-}{5é-}`, 'try in it');
}

// functions that stop and go on
{
  const steps = function* (n) { let s = none + ''; for (let i = 0; i < n; i++) { s += 'a' + i; yield s; s += '.'; } return s; };
  eq([ ...steps(4) ].join(), 'a0,a0.a1,a0.a1.a2,a0.a1.a2.a3', 'generator');
  const told = function* () { let s = none + ''; try { for (;;) { s += yield s.length; junk(); } } finally { yield s; } };
  const it = told();
  it.next();
  for (const x of [ 'one', 2, null, 'ж' ]) it.next(x);
  eq(it.return().value, 'one2nullж', 'generator with try');
}
Promise.resolve().then(async () => {
  const wait = async x => { junk(); return x; };
  const all = [];
  let s = none + '';
  for (let i = 0; i < 6; i++) { s += await wait('w' + i); all.push(s); s += (await wait(i)) * 2; }
  eq(all[2] + ' ' + s, 'w00w12w2 w00w12w24w36w48w510', 'async');
  console.log('ok');
}).catch(e => { console.log(e.message); process.exit(1); });
