// a method of a sum that can be a text, a number or a bigint, in a function that is mostly given texts
const none = String(Date.now()).slice(99);
let out = '';
const show = v => typeof v === 'string' ? JSON.stringify(v) : Array.isArray(v) ? `[${v.map(show).join()}]` : String(v);
const add = (k, v) => { out += k + show(v); };

function parts(s, t) { return (s + t).split(','); }
for (const [ s, t ] of [ [ 'a' + none, 'b,c' ], [ 'c', 'd' + none ] ]) { let r; try { r = parts(s, t); } catch (e) { r = e.name; } add(' text ', r); }
for (const x of [ 12, null, { toString: () => 'obj' }, [ 1, 2 ], 'text' ]) { let r; try { r = parts(x, x); } catch (e) { r = e.name; } add(' other ', r); }

if (out !== ' text ["ab","c"] text ["cd"] other "TypeError" other "TypeError" other ["objobj"] other ["1","21","2"] other ["texttext"]') throw new Error(out);
console.log('ok');
