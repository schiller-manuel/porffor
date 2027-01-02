// the text methods ask an expression for a method named after a symbol, which a program can delete
const later = process.argv[9] ?? '';
const check = (name, got, want) => { if (got !== want) throw new Error(`${name}: ${got} instead of ${want}`); };
const thrown = f => { try { return String(f()); } catch (e) { return e.constructor.name; } };
const uses = {
  match: s => s.match(/b/).index,
  matches: s => s.match(/[bc]/g).length,
  matchAll: s => { let n = 0; for (const m of s.matchAll(/[bc]/g)) n += m.index; return n; },
  search: s => s.search(/b/),
  split: s => s.split(/b/).length,
  replace: s => s.replace(/b/, 'x'),
};
const all = () => Object.keys(uses).map(k => k + ' ' + thrown(() => uses[k]('ab/b/c' + later))).join(', ');
check('before', all(), 'match 1, matches 3, matchAll 9, search 1, split 3, replace ax/b/c');
delete RegExp.prototype[Symbol.search];
check('search', all(), 'match 1, matches 3, matchAll 9, search TypeError, split 3, replace ax/b/c');
delete RegExp.prototype[Symbol.match];
delete RegExp.prototype[Symbol.matchAll];
check('match', all(), 'match TypeError, matches TypeError, matchAll TypeError, search TypeError, split 3, replace ax/b/c');
// these look for the text of the expression then
delete RegExp.prototype[Symbol.split];
delete RegExp.prototype[Symbol.replace];
check('split', all(), 'match TypeError, matches TypeError, matchAll TypeError, search TypeError, split 2, replace abxc');
console.log('ok');
