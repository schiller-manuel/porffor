// what is added to may be missing, and objects known while compiling stand beside ones that aren't
const count = Number(process.argv[30] ?? 9);
const never = () => Math.random() > 2;
const any = x => JSON.parse(never() ? '1' : 'null') ?? x;
const eq = (a, b, what) => { if (a !== b) throw new Error(`${what}: ${JSON.stringify(a)} instead of ${JSON.stringify(b)}`); };
const upTo = (n, f) => Array.from({ length: n }, (_, i) => f(i)).join('');

class Text { constructor(s) { this.s = s; this.n = 0; } }
class Other { constructor(s) { this.k = 1; this.z = 'z'; this.s = s; } }

// nothing at times: the error comes before what is added is asked for, and nothing has changed
{
  const run = n => {
    let o = null, all = '', asked = 0;
    const ask = x => { asked++; return x; };
    for (let i = 0; i < n * 4; i++) {
      if (i % 4 === 0) { if (o) all += o.s + ';'; o = i % 8 === 0 ? new Text('') : new Other('o'); }
      o.s += i;
      o.s += '-' + ask(i) + '.';
    }
    return all + o.s + asked;
  };
  eq(run(count), upTo(count, i => (i ? ';' : '') + (i % 2 ? 'o' : '') + upTo(4, k => `${i * 4 + k}-${i * 4 + k}.`)) + count * 4, 'made one after the other');

  const some = n => {
    const l = [ new Text('a'), null, new Other('b'), undefined ], asked = [];
    let errors = 0;
    for (let i = 0; i < n * 4; i++) try { l[i % 4].s += (asked.push(i), i); } catch (e) { eq(e.name, 'TypeError', 'name'); errors++; }
    return l[0].s + l[2].s + ' ' + errors + ' ' + asked.length;
  };
  eq(some(count), 'a' + upTo(count, i => i * 4) + 'b' + upTo(count, i => i * 4 + 2) + ` ${count * 2} ${count * 2}`, 'nothing at times');

  const last = n => {
    const l = [];
    for (let i = 0; i < n; i++) {
      if (i % 3 === 0) l.push(new Text('<'));
      l.at(-1).s += i;
      l[l.length - 1].s += '/';
      l[0].s += '.';
    }
    return l.map(x => x.s).join(' ');
  };
  eq(last(5), '<0/.1/.2/... <3/4/', 'the last of a list');

  const find = n => {
    const m = new Map([ [ 'a', new Text('a') ], [ 'b', new Other('b') ] ]);
    let missing = 0;
    for (let i = 0; i < n * 3; i++) try { m.get([ 'a', 'b', 'c' ][i % 3]).s += i; } catch { missing++; }
    return m.get('a').s + m.get('b').s + missing;
  };
  eq(find(3), 'a036b1473', 'found in a map');
}

// known and unknown ones in one place, with what belongs to one handed to another
{
  const mixed = n => {
    const l = [ new Text('a'), any({ s: 'u', n: 2 }), new Other('b'), any({ s: 1.5 }), any(new Map()) ], kept = [];
    for (let i = 0; i < n; i++) {
      const o = l[i % 5];
      o.s += i;
      o.s += 'x';
      if (i % 7 === 3) { kept.push(o.s); l[(i + 1) % 5].s = o.s; }
      if (i % 11 === 10) l[(i + 2) % 5].s = '';
    }
    return [ ...l.map(x => x.s + ''), ...kept ];
  };
  const plain = n => {
    const l = [ 'a', 'u', 'b', 1.5, undefined ], kept = [], sum = (a, b) => typeof a === 'string' ? [ a, b ].join('') : a + b;
    for (let i = 0; i < n; i++) {
      l[i % 5] = sum(sum(l[i % 5], i), 'x');
      if (i % 7 === 3) { kept.push(l[i % 5]); l[(i + 1) % 5] = l[i % 5]; }
      if (i % 11 === 10) l[(i + 2) % 5] = '';
    }
    return [ ...l.map(String), ...kept ];
  };
  for (const n of [ 1, 6, 30, 77, count * 40 ]) eq(mixed(n).join(), plain(n).join(), 'mixed ' + n);

  // longer than what is put together at once
  const long = n => {
    const a = new Text(''), u = any({ s: '' }), l = [ a, u ], piece = 'piece of text '.repeat(9);
    let r = 0;
    for (let i = 0; i < n * 2; i++) { const o = l[i & 1]; o.s += piece; r += o.s.length; }
    a.s += u.s; u.s += a.s;
    const was = a.s, its = u.s;
    for (let i = 0; i < n * 2; i++) { const o = l[i & 1]; o.s += i & 1 ? '\u2192' : '.'; }
    eq(was.length, 126 * n * 2, 'what was there'); eq(its.length, 126 * n * 3, 'what was there as well');
    eq(a.s, piece.repeat(n * 2) + '.'.repeat(n), 'known'); eq(u.s, piece.repeat(n * 3) + '\u2192'.repeat(n), 'unknown');
    return r;
  };
  eq(long(40), 126 * 40 * 41, 'long');

  const unlike = n => {
    const l = [ new Text('t'), any({ get s() { return 'got'; }, set s(x) { this.was = x; } }), any(Object.create({ s: 'up' })), any([]) ];
    for (let i = 0; i < n * 4; i++) { const o = l[i % 4]; o.s += i; }
    return l.map(x => x.s + '|' + x.was).join() + Object.keys(l[2]);
  };
  eq(unlike(2), 't04|undefined,got|got5,up26|undefined,NaN|undefineds', 'accessors, prototypes and lists');
}

// what stands further up belongs to all
{
  class Base {}
  Base.prototype.s = 'up';
  class Sub extends Base { constructor(k) { super(); this.k = k; } }
  const inherited = n => {
    const l = [ new Sub(0), null, new Sub(1), any({ s: 'u' }) ];
    let errors = 0, r = '';
    for (let i = 0; i < n * 4; i++) {
      if (i % 3 === 0) Base.prototype.s += '+';
      try { l[i % 4].s += i; } catch { errors++; }
      r += new Sub(i).s.length + ' ';
    }
    return l.map(x => x?.s).join() + errors + Base.prototype.s + r;
  };
  eq(inherited(2), 'up+04,,up+26,u372up+++3 3 3 4 4 4 5 5 ', 'inherited');
}

// what is added changes the same object
{
  const nested = n => {
    const l = [ new Text('('), any({ s: '[' }), new Other('{') ], kept = [];
    const more = (o, x) => { o.s += x; return x; }, keep = (o, x) => { kept.push(o.s); return x; };
    for (let i = 0; i < n * 3; i++) {
      const o = l[i % 3];
      o.s += more(o, 'lost');
      o.s += more(l[(i + 1) % 3], '!') + keep(o, i);
      o.s += { toString() { o.s += 'gone'; kept.push(o.s); return '?'; } };
    }
    return l.map(x => x.s).join() + ' ' + kept.join();
  };
  const plain = n => {
    const l = [ '(', '[', '{' ], kept = [], put = (k, ...x) => { l[k] = [ l[k], ...x ].join(''); };
    for (let i = 0; i < n * 3; i++) {
      const k = i % 3;
      put(k, 'lost');
      kept.push(l[k]);
      put((k + 1) % 3, '!');
      put(k, '!', i);
      kept.push(l[k] + 'gone');
      put(k, '?');
    }
    return l.join() + ' ' + kept.join();
  };
  eq(nested(4), plain(4), 'nested');

  const thrown = n => {
    const l = [ new Text('a'), any({ s: 'b' }), null ];
    const boom = i => { if (i % 2) throw new RangeError('odd'); return i; };
    const seen = [];
    for (let i = 0; i < n * 3; i++) try { l[i % 3].s += boom(i); } catch (e) { seen.push(e.name[0]); }
    return l[0].s + l[1].s + seen.join('');
  };
  eq(thrown(3), 'a06b4RTRTRT', 'thrown');
}

// and steps of a generator lie in between
{
  function* steps(l) { for (let i = 0; ; i++) { const o = l[i % l.length]; o.s += yield o.s; o.s += '.'; } }
  const l = [ new Text('a'), any({ s: 'b' }), new Other('c') ], g = steps(l), kept = [];
  for (let i = 0; i < 12; i++) { const x = g.next(i).value; kept.push(x); if (i % 4 === 3) l[i % 3].s += 'lost'; }
  eq(l.map(x => x.s).join(), 'a1.4.7.10.,b2.5.8.11.,c3.6.9.lost', 'steps');
  eq(kept.join(), 'a,b,c,a1.,b2.,c3.,a1.4.,b2.5.,c3.6.,a1.4.7.,b2.5.8.,c3.6.9.', 'kept');
}

// what can't be written stays as it is
{
  const frozen = n => {
    const a = new Text('a'), b = any({ s: 'b' }), l = [ a, b, null ];
    for (let i = 0; i < n * 3; i++) try { l[i % 3].s += i; } catch {}
    const was = a.s + b.s;
    Object.freeze(b);
    for (let i = 0; i < n * 3; i++) try { (() => { 'use strict'; const o = l[i % 3]; o.s += '!'; })(); } catch {}
    return was + ' ' + a.s + b.s;
  };
  eq(frozen(2), 'a03b14 a03!!b14', 'frozen');
  const closed = n => {
    'use strict';
    const a = new Text('a'), b = new Text('b'), l = [ a, b, null ];
    let errors = 0;
    for (let i = 0; i < n * 3; i++) try { l[i % 3].s += i; } catch { errors++; }
    Object.freeze(a);
    for (let i = 0; i < n * 3; i++) try { l[i % 3].s += '!'; } catch { errors++; }
    return a.s + b.s + errors;
  };
  eq(closed(2), 'a03b14!!6', 'frozen although known');
}
console.log('ok');
