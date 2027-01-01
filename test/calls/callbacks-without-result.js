// `f(x) === false`: a callback that returns nothing, 0, '' or null didn't say false
const out = [];
function each(list, f) {
  let at = 0;
  for (;;) { if (at >= list.length) break; if (f(list[at], at) === false) break; at++; }
  return at;
}
function eachBefore(list, f) {
  let at = 0;
  for (;;) { if (at >= list.length) break; if (f(list[at], at) !== true) at++; else break; }
  return at;
}
const text = typeof process === 'object' && process.argv.length > 99 ? 'a' : 'b';
const list = [ 'a', 'b', 'c', 'd' ];
out.push(each(list, (name, at) => { if (text === name) out.push(at); }));
out.push(each(list, (name, at) => { if (text === name) out.push(at); return; }));
out.push(each(list, (name, at) => { if (text === name) out.push(at); return 0; }));
out.push(each(list, (name, at) => { if (text === name) out.push(at); return ''; }));
out.push(each(list, (name, at) => { if (text === name) out.push(at); return null; }));
out.push(each(list, (name, at) => { if (text === name) out.push(at); return void 0; }));
out.push(each(list, (name, at) => { if (text === name) return false; out.push(at); }));
out.push(each(list, (name, at) => { out.push(at); return false; }));
out.push(eachBefore(list, (name, at) => { if (text === name) out.push(at); return 1; }));
out.push(eachBefore(list, (name, at) => { if (text === name) out.push(at); return 'yes'; }));
out.push(eachBefore(list, (name, at) => { if (text === name) return true; out.push(at); }));
out.push(eachBefore(list, (name, at) => { out.push(at); return true; }));

const nothing = x => { if (x === 1) out.push('one'); };
const zero = x => { if (typeof x === 'string') return 0; return 1; };
const empty = x => { if (x === 3) return ''; return false; };
for (const v of [ 1, 'text', 3, null, undefined ]) {
  if (nothing(v) === false) out.push('false'); else out.push(typeof v, String(v));
  if (nothing(v)) out.push('true'); else out.push(typeof v, String(v));
  if (zero(v) === false) out.push('false'); else out.push(typeof v, String(v));
  if (zero(v) !== true) out.push(typeof v, String(v)); else out.push('true');
  if (zero(v)) out.push('one'); else out.push(String(v));
  if (empty(v) === false) out.push(String(v)); else out.push('empty', typeof v);
}

const got = out.join(' ');
const want = '1 4 1 4 1 4 1 4 1 4 1 4 0 1 0 0 1 4 1 4 0 1 0 0 one number 1 one number 1 number 1 number 1 one 1 string text string text string text string text text text number 3 number 3 number 3 number 3 one empty number object null object null object null object null one null undefined undefined undefined undefined undefined undefined undefined undefined one undefined';
if (got !== want) throw new Error(`got ${got}\nwant ${want}`);
