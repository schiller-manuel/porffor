// built-ins get regular expressions themselves, not copies: what is found again is the same one, with its lastIndex
const said = [];
const say = (...x) => { said.push(x.join(' ')); };
const part = (name, f) => { try { say(name, f()); } catch (e) { say(name, 'threw', e.constructor.name); } };
for (let i = 1; i < 3; i++) {
  part('kept in a map', () => { const r = /a/g, m = new Map([ [ 1, 2 ] ]); m.set('k', r); m.get('k').lastIndex = i; return `${r.lastIndex} ${m.get('k') === r} ${m.get('k').test('aaaa')} ${r.lastIndex}`; });
  part('keys of a map', () => { const r = /a/, s = /a/, m = new Map([ [ r, i ] ]); m.set(s, 5); return `${m.size} ${m.get(r)} ${m.get(s)} ${m.has(/a/)} ${m.delete(r)} ${m.has(r)} ${m.has(s)}`; });
  part('in a set', () => { const r = /b/, s = new Set([ r ]); s.add(r).add(/b/); return `${s.size} ${s.has(r)} ${s.has(/b/)} ${[ ...s ][0] === r}`; });
  part('held weakly', () => { const r = /a/g, m = new WeakMap(), s = new WeakSet(); m.set(r, i); s.add(r); r.lastIndex = 1; return `${m.get(r)} ${m.has(/a/g)} ${s.has(r)} ${s.has(/a/g)}`; });
  part('put in when missing', () => { const r = /c/g, m = new Map(); m.getOrInsert(1, r).lastIndex = i; return `${r.lastIndex} ${m.getOrInsert(1, null) === r} ${m.getOrInsertComputed(2, () => r) === r}`; });
  part('with a name of its own', () => { const r = /a/; r.title = 'n' + i; const m = new Map([ [ 'x', r ] ]); return m.get('x').title; });
  part('gone over', () => { const r = /a/g, m = new Map([ [ 1, r ] ]); let o = ''; for (const [ k, v ] of m) { v.lastIndex = 3; o += `${k} ${v === r} `; } m.forEach(v => { o += v === r; }); return `${o} ${r.lastIndex}`; });
  part('splice', () => { const r = /a/g, a = [ i, 2 ]; a.splice(1, 0, r); a[1].lastIndex = i; return `${r.lastIndex} ${a[1] === r} ${a.length}`; });
  part('of', () => { const r = /a/g, a = Array.of(r, i); a[0].lastIndex = i; return `${r.lastIndex} ${a[0] === r}`; });
  part('bind', () => { const r = /a/g, f = (x => x).bind(null, r); f().lastIndex = i; return `${r.lastIndex} ${f() === r}`; });
  part('is', () => { const r = /a/g; return `${Object.is(r, r)} ${Object.is(r, /a/g)} ${Object.is(r, i)}`; });
  part('assign', () => { const r = /a/g; Object.assign(r, { lastIndex: i, more: 'm' }); return `${r.lastIndex} ${r.more}`; });
  part('sort', () => { const r = /b/g, a = [ r, /a/ ].sort(); a[1].lastIndex = i; return `${r.lastIndex} ${a[1] === r}`; });
}

const want = [
  'kept in a map 1 true true 2',
  'keys of a map 2 1 5 false true false true',
  'in a set 2 true false true',
  'held weakly 1 false true false',
  'put in when missing 1 true true',
  'with a name of its own n1',
  'gone over 1 true true 3',
  'splice 1 true 3',
  'of 1 true',
  'bind 1 true',
  'is true false false',
  'assign 1 m',
  'sort 1 true',
  'kept in a map 2 true true 3',
  'keys of a map 2 2 5 false true false true',
  'in a set 2 true false true',
  'held weakly 2 false true false',
  'put in when missing 2 true true',
  'with a name of its own n2',
  'gone over 1 true true 3',
  'splice 2 true 3',
  'of 2 true',
  'bind 2 true',
  'is true false false',
  'assign 2 m',
  'sort 2 true'
];
let wrong = 0;
for (let i = 0; i < Math.max(said.length, want.length); i++) if (said[i] !== want[i]) { wrong++; console.log(`got      ${said[i]}\nexpected ${want[i]}`); }
if (wrong) throw new Error(wrong + ' wrong');
