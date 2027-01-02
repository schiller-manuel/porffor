// values conditions told something about, where the sides of those conditions meet again
const check = (is, want, what) => { if (!Object.is(is, want)) throw new Error(`${what}: ${String(is)} instead of ${String(want)}`); };
const more = process.argv.length > 1 ? 1 : 0;
const things = [ { kind: 'circle', r: 2 }, { kind: 'square', side: 3 }, { kind: 'text', text: 'abc', length: 9 }, { other: 1 } ];

// both sides meet: it can be everything it was before
const after = x => {
  let t = '';
  if (x.kind === 'circle') t += x.r; else t += '-';
  if (x.kind === 'square' && x.side > 2) t += x.side;
  return t + (x.kind === 'text' ? x.text : x.other === undefined ? '' : x.other);
};
check(things.map(after).join(), '2,-3,-abc,-1', 'both sides');

// one side leaves: what the others told stays known
const left = x => {
  if (x.kind === 'circle') x.seen = 'c'; else if (x.kind === 'square') x.seen = 's'; else return 'none';
  return x.seen + (x.kind === 'circle' ? x.r : x.side);
};
check(things.map(left).join(), 'c2,s3,none,none', 'one side leaves');

// loops: each round begins with the value itself
const rounds = list => {
  let found = 0, x = list[0];
  for (let i = 0; i < list.length; i++) {
    const was = x;
    while ('kind' in x && x.kind !== 'text') { found++; if (x.kind === 'square') break; x = list[1]; }
    if (x === was) x = list[i + 1] ?? list[0];
    if (!('kind' in x)) found += 100;
  }
  return found;
};
check(rounds(things), 103, 'loops');

// the same with what is in a loop, and values that change in between
const walk = node => {
  let depth = 0;
  while (node) { if (node.next && node.next.value > node.value) depth++; else if (node.next === null) depth += 10; node = node.next; }
  return depth;
};
check(walk({ value: more, next: { value: 2, next: { value: 1, next: null } } }), 11, 'a list');

// lists of arguments
function sum(...xs) { let t = 0; for (let i = 0; i < xs.length; i++) if (xs.length > 1 && xs[i] !== undefined) t += xs[i]; return t; }
function last() { let k = arguments.length; while (k > 0 && arguments[k - 1] === undefined) k--; return k > 0 ? arguments[k - 1] : 'nothing'; }
check(sum(1, 2, 3 * more) + sum(5), 6, 'rest');
check(`${last(1, 2, undefined)} ${last()} ${last(undefined)}`, '2 nothing nothing', 'arguments');
function kept(...xs) { const all = []; for (const n of [ 0, 1 ]) { if (xs.length > n) all.push(xs); } xs.push(4); return all.length ? all[0].length : 0; }
check(kept(1, 2), 3, 'the list itself');

// what is no object
const fails = (f, x) => { try { return f(x); } catch (e) { return e.constructor.name; } };
const has = x => { let n = 0; for (let i = 0; i < 2; i++) { if ('kind' in x) n++; else n += 10; } return n; };
check([ ...things, undefined, 5 ].map(x => fails(has, x)).join(), '2,2,2,20,TypeError,TypeError', 'in');
const kind = x => { let n = 0; for (let i = 0; i < 2; i++) { if (x.kind === 'circle') n++; else if (x?.kind) n += 10; } return n; };
check([ ...things, undefined, 5 ].map(x => fails(kind, x)).join(), '2,20,20,0,TypeError,0', 'kind');
