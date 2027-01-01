// hasOwnProperty over objects of several kinds, some without having been given what is asked for
const said = [], say = (...a) => { said.push(a.map(x => x === null ? 'null' : typeof x === "bigint" ? x + "n" : typeof x === "object" ? JSON.stringify(x, (k, v) => typeof v === "bigint" ? v + "n" : v) : String(x)).join(' ')); };
class Token { constructor(type, content, alias) { this.type = type; this.content = content; if (alias) this.alias = alias; } }
class Rest { constructor() { this.next = null; } }
const n = process.argv.length, own = Object.prototype.hasOwnProperty;
const list = [ new Token('a', 'x'), new Token('b', 'y', 'c'), new Rest() ];
for (let i = 0; i < n; i++) list.push(i & 1 ? new Token('t' + i, '') : new Rest());
const names = [ 'type', 'content', 'alias', 'next', 'none' ];
for (const k of names) say(k, list.map(x => x.hasOwnProperty(k) ? 1 : 0).join(''), list.map(x => own.call(x, k) ? 1 : 0).join(''), list.map(x => Object.hasOwn(x, k) ? 1 : 0).join(''));
say(list.map(x => x.hasOwnProperty('alias')).join(), list.map(x => own.call(x, 'next')).join());
const old = list[1].alias;
list[0].alias = undefined;
delete list[1].alias;
say(list.slice(0, 3).map(x => own.call(x, 'alias')).join(), old, list[0].type + list[0].content, list[1].type + list[1].content, 'alias' in list[0], 'alias' in list[1]);

// grammars: some of the keys are functions or patterns, one is the rest
const grammar = { comment: [ { pattern: /\/\/.*/, greedy: true } ], word: /\w+/, inside: null, rest: undefined };
grammar.inside = { 'a b': grammar.word, rest: grammar };
const walk = (g, seen, depth) => {
  const out = [];
  for (const k in g) {
    if (!g.hasOwnProperty(k) || !g[k]) continue;
    const l = Array.isArray(g[k]) ? g[k] : [ g[k] ];
    for (const p of l) out.push(k + ':' + (p.pattern || p instanceof RegExp ? (p.pattern || p).source : depth ? walk(p, seen, depth - 1).join() : '…') + (p.greedy ? '!' : ''));
  }
  return out;
};
say(walk(grammar, new Set(), n > 100 ? 0 : 2).join(' '));

const want = [
  'type 11001 11001 11001',
  'content 11001 11001 11001',
  'alias 01000 01000 01000',
  'next 00110 00110 00110',
  'none 00000 00000 00000',
  'false,true,false,false,false false,false,true,true,false',
  'true,false,false c ax by true false',
  "comment:\\/\\/.*! word:\\w+ inside:a b:\\w+,rest:comment:\\/\\/.*!,word:\\w+,inside:…"
];
want.forEach((x, i) => { if (said[i] !== x) throw new Error(`line ${i + 1}: ${said[i]} instead of ${x}`); });
