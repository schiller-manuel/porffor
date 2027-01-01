// a template starts with an empty text: what stands next is what grows, where it is a text
const count = Number(process.argv[30] ?? 9);
const never = () => Math.random() > 2;
const any = x => JSON.parse(never() ? '1' : 'null') ?? x;
const eq = (a, b, what) => { if (a !== b) throw new Error(`${what}: ${JSON.stringify(a)} instead of ${JSON.stringify(b)}`); };
const upTo = (n, f) => Array.from({ length: n }, (_, i) => f(i)).join('');

// variables
{
  const local = n => { let s = ''; for (let i = 0; i < n; i++) s = `${s}<b>${i}</b>`; return s; };
  eq(local(count), upTo(count, i => `<b>${i}</b>`), 'a variable');
  eq(local(count * 50), upTo(count * 50, i => `<b>${i}</b>`), 'a longer one');

  const nested = n => { let s = 'a'; for (let i = 0; i < n; i++) s = `${`${`${s}-`}${i}`};`; return s; };
  eq(nested(count), 'a' + upTo(count, i => `-${i};`), 'templates in templates');

  const same = n => { let s = 'a'; for (let i = 0; i < n; i++) { s = `${s}`; s += i; s = '' + s; s = '' + `${s}`; } return s; };
  eq(same(count), 'a' + upTo(count, i => i), 'nothing added');

  const mixed = n => { let s = 'a'; for (let i = 0; i < n; i++) { s = '' + (s + i); s = `${s + '.'}${i}`; s = `${'' + (s + ',')}${''}`; } return s; };
  eq(mixed(count), 'a' + upTo(count, i => `${i}.${i},`), 'sums in templates');

  const wide = n => { let s = ''; for (let i = 0; i < n; i++) s = `${s}${i % 4 === 2 ? 'ж' : 'é'}${i}`; return s; };
  eq(wide(count), upTo(count, i => (i % 4 === 2 ? 'ж' : 'é') + i), 'wide characters');

  const front = n => { let s = ''; for (let i = 0; i < n; i++) { s = `${i}${s}`; s = `${''}${''}${i}${s}`; } return s; };
  eq(front(4), '33221100', 'put in front');

  const twice = n => { let s = 'ab'; for (let i = 0; i < n; i++) s = `${s}${s}${i}`; return s; };
  eq(twice(3), 'abab0abab01abab0abab012', 'added to itself');
}

// what is no text at first
{
  const number = n => { let s = 1; for (let i = 0; i < n; i++) s = `${s}` + i; return s; };
  eq(number(count), '1' + upTo(count, i => i), 'a number');

  const later = n => { let s = 1; for (let i = 0; i < n; i++) if (i % 3) s = `${s}${i}`; else s += i; return s; };
  eq(later(7), '1123456', 'a number for a while');

  const missing = n => { let s; for (let i = 0; i < n; i++) s = `${s}${i}`; return s; };
  eq(missing(count), 'undefined' + upTo(count, i => i), 'undefined');

  const unknown = (s, n) => { for (let i = 0; i < n; i++) s = `${s}${i}`; return s; };
  eq(any(unknown)(any(null), count), 'null' + upTo(count, i => i), 'unknown');
  eq(any(unknown)(any({ toString: () => 'o' }), count), 'o' + upTo(count, i => i), 'an object');
}

// kept, looked at and handed on in between
{
  const kept = n => { let s = ''; const l = []; for (let i = 0; i < n; i++) { s = `${s}${i},`; l.push(s); s = `${s};`; } return l.join('|') + s; };
  eq(kept(4), '0,|0,;1,|0,;1,;2,|0,;1,;2,;3,0,;1,;2,;3,;', 'kept');

  const looked = n => {
    let s = '', last = 0, lines = 0;
    for (let i = 0; i < n; i++) {
      s = `${s}${i % 3 ? i : '\n'}`;
      if (s.charCodeAt(s.length - 1) === 10) { lines++; last = s.length; }
      if (s.length - last > 5) { s = `${s}\n`; last = s.length; }
    }
    return [ s.replaceAll('\n', '/'), lines, last ].join(' ');
  };
  eq(looked(12), '/12/45/78/1011 4 10', 'looked at');

  const two = n => { let s = '', t = ''; for (let i = 0; i < n; i++) { t = `${s}${i}`; s = `${t}|`; } return `${s} ${t}`; };
  eq(two(4), '0|1|2|3| 0|1|2|3', 'from one to the other');
}

// what is put in runs code which changes the text, or throws
{
  const changed = n => {
    let s = 'a';
    const o = { toString() { s = `${s}!`; return 'o'; } };
    for (let i = 0; i < n; i++) { s = `${s}${o}`; s = `${s}${i}${(s = `${s}lost`, '.')}`; }
    return s;
  };
  eq(changed(count), 'a' + upTo(count, i => `o${i}.`), 'changed in between');

  const thrown = n => {
    let s = '', errors = 0;
    for (let i = 0; i < n; i++) try { s = `${s}${i}${i % 3 === 1 ? any(Symbol()) : ''}`; } catch { errors++; }
    return s + ' ' + errors;
  };
  eq(thrown(9), '023568 3', 'thrown in between');
}

// fields, elements, captured variables, objects as dictionaries
{
  class Out {
    #p = ''; s = '';
    add(x) { this.s = `${this.s}${x},`; this.#p = `${this.#p}<${x}>`; return this; }
    get all() { return `${this.s} ${this.#p}`; }
  }
  const out = n => { const o = new Out(), p = new Out(); for (let i = 0; i < n; i++) (i % 3 ? o : p).add(i); return `${o.all} ${p.all}`; };
  eq(out(6), '1,2,4,5, <1><2><4><5> 0,3, <0><3>', 'fields');

  const captured = n => {
    let s = '';
    const add = x => { s = `${s}${x}.`; }, get = () => s, l = [];
    for (let i = 0; i < n; i++) { add(i); if (i % 2) l.push(get()); }
    return `${l} ${s}`;
  };
  eq(captured(5), '0.1.,0.1.2.3. 0.1.2.3.4.', 'captured');

  const elements = n => { const l = [ '', 'b' ]; for (let i = 0; i < n; i++) l[i % 2] = `${l[i % 2]}${i}`; return l.join(' '); };
  eq(elements(7), '0246 b135', 'elements');

  const keys = n => { const o = {}; for (let i = 0; i < n; i++) { const k = 'k' + i % 3; o[k] = `${o[k] ?? ''}${i}`; } return JSON.stringify(o); };
  eq(keys(8), '{"k0":"036","k1":"147","k2":"25"}', 'keys');

  const general = n => { const o = any({ s: '', n: 1 }); for (let i = 0; i < n; i++) { o.s = `${o.s}${i}`; o.n = `${o.n}${i}`; } return `${o.s} ${o.n}`; };
  eq(general(count), `${upTo(count, i => i)} 1${upTo(count, i => i)}`, 'unknown objects');
}
console.log('ok');
