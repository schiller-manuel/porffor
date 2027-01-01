// texts that grow in properties and in captured variables have room behind them, as many of them as there are,
// until somebody else gets to see them
const never = () => Math.random() > 2;
const eq = (a, b, what) => { if (a !== b) throw new Error(`${what}: ${JSON.stringify(a)} instead of ${JSON.stringify(b)}`); };
const upTo = (n, f) => Array.from({ length: n }, (_, i) => f(i)).join('');
let trash;
const junk = () => { const l = []; for (let i = 0; i < 300; i++) l.push('junk ' + i + ' '.repeat(i)); trash = l; };

class Text {
  constructor(s) { this.s = s; this.n = 0; }
  add(x) { this.s += x; this.n++; }
  three(a, b, c) { this.s += a + b + c; }
  tag(name, k) { this.s += '<' + name + ' n="' + k + '">'; }
  end() { this.s += '\n'; }
}

// more of them than anybody counts, with collections in between
{
  const many = n => {
    const l = [];
    for (let i = 0; i < 50; i++) l.push(new Text(''));
    for (let i = 0; i < n; i++) { const t = l[i % 50]; t.add(i % 10); if (i % 3 === 0) t.end(); if (i % 999 === 0) junk(); }
    return l;
  };
  many(20000).forEach((t, k) => eq(t.s, upTo(400, i => `${k % 10}${(k + i * 50) % 3 === 0 ? '\n' : ''}`), 'many ' + k));

  const make = () => { let s = ''; return { add: x => { s += x; }, get: () => s, size: () => s.length }; };
  const all = [];
  for (let i = 0; i < 30; i++) all.push(make());
  for (let i = 0; i < 9000; i++) { all[i % 30].add(i % 7); if (i % 2000 === 0) junk(); }
  all.forEach((t, k) => { eq(t.size(), 300, 'captured'); eq(t.get(), upTo(300, i => (k + i * 30) % 7), 'captured ' + k); });
}

// every length on the way, added in one piece and in several
{
  const long = 'abcdefghijklmnopqrstuvwxyz'.repeat(30);
  for (let step = 1; step < 140; step += step < 40 ? 1 : 17) {
    const one = new Text(''), several = new Text(''), x = long.slice(0, step);
    let want = '', tags = '';
    for (let i = 0; want.length < 1500; i++) {
      one.add(x); want += x;
      several.tag(x, i); tags = tags.concat('<', x, ' n="', i, '">');
      eq(one.s.length, want.length, 'length');
      eq(several.s.length, tags.length, 'length of several');
    }
    eq(one.s, want, 'one ' + step);
    eq(several.s, tags, 'several ' + step);
  }
}

// what is handed out stays as it was, whoever goes on with it
{
  const t = new Text('a'), other = new Text('');
  const kept = [];
  for (let i = 0; i < 40; i++) {
    t.add(i);
    if (i % 3 === 0) kept.push(t.s);
    if (i % 7 === 0) { other.s = t.s; other.add('!'); kept.push(other.s); }
    t.end();
  }
  const upto = n => 'a' + upTo(n, i => i + '\n') + n;
  let k = 0;
  for (let i = 0; i < 40; i++) {
    if (i % 3 === 0) eq(kept[k++], upto(i), 'kept ' + i);
    if (i % 7 === 0) eq(kept[k++], upto(i) + '!', 'of the other ' + i);
  }
  eq(other.s, upto(35) + '!', 'the other');

  const m = new Map(), o = {}, s = new Text('k');
  for (let i = 0; i < 20; i++) { s.add('e'); m.set(s.s, i); o[s.s] = i; s.add('y'); s.s = s.s.slice(0, -1); }
  for (let i = 0; i < 20; i++) { eq(m.get('k' + 'e'.repeat(i + 1)), i, 'key of a map'); eq(o['k' + 'e'.repeat(i + 1)], i, 'name'); }

  const a = new Text('x'), b = new Text('y');
  for (let i = 0; i < 12; i++) { a.add(1); b.add(2); const x = a.s; a.s = b.s; b.s = x; a.add(3); }
  eq(a.s, 'x' + '123'.repeat(6), 'swapped');
  eq(b.s, 'y' + '231'.repeat(6), 'swapped as well');
}

// one that is empty takes over what is added, which goes on growing where it comes from
{
  const field = (o, n) => {
    let t = 'a';
    for (let i = 0; i < n; i++) t += 'b';
    o.s += t;
    for (let i = 0; i < n; i++) t += 'c';
    return o.s + '|' + t;
  };
  eq(field(new Text(''), 9), 'abbbbbbbbb|abbbbbbbbbccccccccc', 'field');
  const fields = (l, n) => {
    let t = '', r = '';
    for (let i = 0; i < n; i++) { t += 'b' + i; l[i].s += t; t += 'c'; l[i].s += '!'; t += 'd'; }
    for (let i = 0; i < n; i++) r += l[i].s + ' ';
    return r + t;
  };
  eq(fields(Array.from({ length: 4 }, () => new Text('')), 4), 'b0! b0cdb1! b0cdb1cdb2! b0cdb1cdb2cdb3! b0cdb1cdb2cdb3cd', 'fields');
  const captured = n => {
    let kept = '', t = '';
    const more = x => { kept += x; };
    for (let i = 0; i < n; i++) t += i;
    more(t);
    for (let i = 0; i < n; i++) t += 'c';
    more('!');
    return kept + ' ' + t;
  };
  eq(captured(5), '01234! 01234ccccc', 'captured');
  const inside = n => {
    let kept = '', t = '';
    const size = () => kept.length;
    for (let i = 0; i < n; i++) { t += i; kept += t; t += 'x'; kept += size(); if (i % 2) kept = ''; }
    return kept + ' ' + t;
  };
  eq(inside(5), '0x1x2x3x49 0x1x2x3x4x', 'captured and added to where it is made');
  const either = n => {
    let kept = never() ? 1.5 : '', t = '';
    const more = x => { kept += x; };
    for (let i = 0; i < n; i++) { for (let k = 0; k < 9; k++) t += k; kept += t; t += 'x'; more('!'); if (i % 2) kept = i % 4 === 1 ? '' : 7; }
    return kept + ' ' + t;
  };
  eq(either(5), '7' + '012345678x'.repeat(4) + '012345678! ' + '012345678x'.repeat(5), 'a number at times');
  const caught = n => {
    let kept = '', t = '';
    for (let i = 0; i < n; i++) try { t += i; kept += t; t += 'x'; if (i === 3) throw 1; kept += '.'; } catch { kept += t + '?'; t += 'y'; kept = ''; }
    return kept + ' ' + t;
  };
  eq(caught(6), '0x1x2x3xy4.0x1x2x3xy4x5. 0x1x2x3xy4x5x', 'in a try statement');
}

// what is added changes the text itself first
{
  const t = new Text('.'), kept = [];
  const more = x => { t.s += x; return x; };
  const seen = x => { kept.push(t.s); return x; };
  const both = x => { t.s += '?'; kept.push(t.s); t.s += '?'; return x; };
  const anew = x => { t.s = 'new'; return x; };
  const grow = n => { for (let i = 0; i < n; i++) t.s += '-'; return n; };
  t.s += more('a'); eq(t.s, '.a', 'added to meanwhile');
  t.s += seen('b'); eq(t.s, '.ab', 'kept meanwhile');
  t.s += both('c'); eq(t.s, '.abc', 'both');
  t.s += anew('d'); eq(t.s, '.abcd', 'replaced meanwhile');
  t.s += grow(500); eq(t.s, '.abcd500', 'grown out of its block');
  t.s += more('e') + more('f') + seen('g'); eq(t.s, '.abcd500efg', 'several');
  t.s += { toString() { more('h'); junk(); return 'i'; } }; eq(t.s, '.abcd500efgi', 'made into a text');
  eq(kept.join(), '.a,.ab?,.abcd500ef', 'what was kept');
}

// and what fails adds nothing
{
  const t = new Text('<');
  const boom = i => { if (i % 4 === 3) throw new RangeError('at ' + i); return i; };
  for (let i = 0; i < 12; i++) try { t.s += boom(i); } catch (e) { t.s += `(${e.message})`; }
  eq(t.s, '<012(at 3)456(at 7)8910(at 11)', 'thrown');
  for (const x of [ Symbol('s'), Object.create(null) ]) {
    let name = '';
    try { t.s += 'never' + x; } catch (e) { name = e.name; }
    try { t.s += x; } catch (e) { name += e.name; }
    eq(name, 'TypeErrorTypeError', 'no text');
  }
  for (let i = 0; i < 3000; i++) t.s += '=';
  eq(t.s, '<012(at 3)456(at 7)8910(at 11)' + '='.repeat(3000), 'after that');
}

// two bytes for each character, from the start or from somewhere on
{
  const t = new Text(''), w = new Text('\u2192'), late = new Text('');
  for (let i = 0; i < 300; i++) {
    t.add(String.fromCharCode(200 + i)); w.add('n'); w.three(i, '\xe4', '\u0100');
    late.tag(i < 150 ? 'a' : '\u03b1', i);
  }
  eq(t.s, upTo(300, i => String.fromCharCode(200 + i)), 'wider and wider');
  eq(w.s, '\u2192' + upTo(300, i => `n${i}\xe4\u0100`), 'wide');
  eq(late.s, upTo(300, i => `<${i < 150 ? 'a' : '\u03b1'} n="${i}">`), 'wide later');
}

// nothing, numbers and what else becomes a text
{
  const t = new Text('');
  t.add(''); eq(t.s, '', 'nothing'); t.three('', '', ''); eq(t.s, '', 'nothing three times');
  const part = ['one ', 'part'].join('');
  t.add(part); t.add('!'); eq(t.s, 'one part!', 'the first is a part'); eq(part, 'one part', 'which stays');
  for (const x of [ 1.5, -0, 1e21, -7, NaN, Infinity, null, undefined, true, [ 1, 2 ], 12345678901 ]) { t.add(x); t.three(x, '|', x); }
  eq(t.s, 'one part!' + [ 1.5, -0, 1e21, -7, NaN, Infinity, null, undefined, true, [ 1, 2 ], 12345678901 ].map(x => `${x}${x}|${x}`).join(''), 'all kinds');
}

// while it waits
{
  class Log { constructor() { this.s = ''; } *steps() { for (let i = 0; i < 3; i++) this.s += yield this.s; } async wait(x) { this.s += await x; this.s += '.'; } }
  const t = new Log(), g = t.steps(), got = [ g.next().value ];
  for (const x of [ 'a', 'b' ]) { t.s += '#'; got.push(g.next(x).value); }
  eq(got.join(), ',a,ab', 'a generator');
  const w = new Log();
  Promise.all([ w.wait('p'), w.wait('q'), w.wait('r') ]).then(() => { if (w.s !== 'r.' && w.s !== 'p.q.r.' && w.s.length !== 2) throw new Error(w.s); console.log('ok', w.s); });
}
if (never()) console.log(trash);
console.log('fine');
