// lists given to known functions and constructors stay apart from what these do with theirs, and endless recursion through lists ends with an error
const box = {};
const u = (f, k) => { box[k] = f; return box[k]; };
const show = (...a) => console.log(a.map(x => Array.isArray(x) ? `[${x.join()}]` : String(x)).join(' '));
u(function (...a) { return box.a(1, ...a.slice(0, 2)) + 1; }, 'a');
u(function () { return box.b.apply(this, arguments) + 1; }, 'b');
u((...a) => box.c(...a) + 1, 'c');
u((...a) => box.d('x', ...a.slice(0, 40)) + 1, 'd');
u(function (l) { return Reflect.apply(box.e, this, [ l ]) + 1; }, 'e');
u(function (l) { return new box.f(...l).x + 1; }, 'f');
for (const k of [ 'a', 'b', 'c', 'd', 'e', 'f' ]) for (const l of [ [ 1, 2 ], Array.from({ length: 50 }, (_, i) => i) ]) {
  let r = 'nothing';
  try { r = k === 'f' ? box[k](l) : box[k](...l); } catch (e) { r = e instanceof RangeError; }
  show(k, l.length, r);
}

function direct(...a) { a.push('more'); a[0] = 'changed'; return a; }
function directArguments(a) { arguments[0] = 'changed'; return arguments.length + String(arguments[0]); }
function returns(...a) { return a; }
function some(a, b, ...r) { r.push(a); return r; }
for (const n of [ 1, 3, 6, 40 ]) {
  const l = u(Array.from({ length: n }, (_, i) => i), 'list');
  const r = direct.apply(null, l), q = returns.apply(null, l), s = some.apply(null, l);
  show(r.length, l.length, l[0], r[0], directArguments.apply(null, l), q === l, q.length, s.length);
  q.push(1); s.push(2);
  show(l.length, direct(...l).length, returns(...l) === l, some(...l).length, l.length);
}
const typed = [ 1, 2, 3 ];
const t1 = returns.apply(null, typed); t1.push(4);
show(typed, t1, direct.apply(null, typed), typed, returns(...typed) === typed);
class K { constructor(...a) { this.a = a; } }
const l = u([ 1, 2, 3, 4, 5 ], 'list'), k = new K(...l), k2 = Reflect.construct(K, l);
k.a.push(6); k2.a.push(7);
show(k.a, k2.a, l);

// built-ins
show(new Set(...u([ [ 1, 2, 2 ] ], 'list')).size, new (u(Map, 'Map'))(...u([ [ [ 1, 2 ] ] ], 'list')).get(1), Array(...u([ 3, 4 ], 'list')), Array.apply(null, u([ 3 ], 'list')).length, [].concat(...u([ [ 1 ], 2, [ 3, 4 ] ], 'list')));
const arr = u([ 1 ], 'arr');
arr.push(...u([ 2, 3 ], 'list')); arr.unshift.apply(arr, u([ 9, 8 ], 'list')); arr.push.apply(arr, arr); arr.splice(...u([ 1, 2, 'in' ], 'list'));
show(arr, arr.length);
