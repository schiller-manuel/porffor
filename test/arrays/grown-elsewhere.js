// loops keep length and elements of lists in variables: a list that gets longer under another name is looked at again
const failed = [];
const same = (name, got, want) => { if (got !== want) failed.push(`${name}: ${got} instead of ${want}`); };
const P = JSON.parse('{"two":2,"n":40,"half":0.5}'), TWO = P.two | 0, N = P.n | 0, HALF = +P.half;
const rows = (k, by) => { const r = []; for (let i = 0; i < k; i++) r.push([ i * by, i + by ]); return r; };

// elements
const elements = (r, n) => {
  const first = r[0];
  let s = 0;
  for (let i = 0; i < n; i++) {
    const row = r[i % 2];
    row[i] = i;
    s += first[0];
    row[0] = i * 2;
  }
  return s;
};
const A = rows(TWO, 1);
same('elements', `${elements(A, N)} ${A[0].length} ${A[1].length} ${A[0][0]} ${A[1][0]} ${A[0][38]}`, '1444 39 40 76 78 38');

// lengths, asked before and after
const lengths = (r, n) => {
  const first = r[0];
  let s = 0;
  for (let i = 0; i < n; i++) {
    const before = first.length, row = r[i & 1];
    row[row.length] = i;
    first[1] = i + 7;
    s += (first.length - before) * 1000 + row[1] + first[before - 1];
  }
  return s;
};
const B = rows(TWO, 1);
same('lengths', `${lengths(B, N)} ${B[0].length} ${B[1].length} ${B[0][1]} ${B[1][1]}`, '21289 22 22 46 2');

// what was past the end before, and isn't now
const behind = (r, n) => {
  const first = r[0];
  let s = 0, none = 0;
  for (let i = 0; i < n; i++) {
    const a = first[i], row = r[0];
    row[i] = i + 1;
    const b = first[i];
    if (a === undefined) none++;
    s += b;
  }
  return `${s} ${none}`;
};
same('past the end', behind(rows(TWO, 1), N), '820 38');

// counted from an end that moves
const turned = (r, n) => {
  const first = r[0];
  let s = 0;
  for (let i = 0; i < n; i++) {
    const end = first.length - 1, row = r[i % 3 ? 0 : 1];
    row[row.length] = i;
    if (i < first.length) { const x = first[end - i]; s += x === undefined ? 1000 : x; }
    s += first[first.length - 1];
  }
  return s;
};
same('from the end', turned(rows(TWO, 1), N), 2769);

// a loop over a list gets to what was put there in it
const over = (r, most) => {
  const first = r[0];
  let s = 0, k = 0;
  for (const x of first) { const row = r[0]; if (row.length < most) row[row.length] = x + 1; s += x; k++; }
  for (let i = 0; i < first.length; i++) { const row = r[0]; if (row.length < most * 2) row[row.length] = first[i] + 1; s += first[i]; k++; }
  return `${s} ${k} ${first.length}`;
};
same('over what grows', over(rows(TWO, 1), N), '1240 120 80');

// integers, then gaps and others
const gaps = (r, n, d) => {
  const first = r[0];
  let s = 0, none = 0;
  for (let i = 0; i < n; i++) {
    const row = r[i & 1];
    row[i * 3] = i;
    for (let j = 0; j < first.length; j++) { const x = first[j]; if (x === undefined) none++; else s += x; }
    row[d] = i;
  }
  return `${s} ${none}`;
};
same('gaps', gaps(rows(TWO, 1), N, 1), '6043 1862');
const halves = (r, n, by) => {
  const first = r[0];
  let s = 0;
  for (let i = 0; i < n; i++) { const row = r[i & 1]; row[row.length] = i * by; for (let j = 0; j < first.length; j++) s += first[j]; }
  return s;
};
same('halves', halves(rows(TWO, 1), N, HALF), 2700);

// every second one of a list that got longer from inside an inner loop
const inner = (r, n) => {
  const first = r[0];
  let s = 0;
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < 3; j++) { const row = r[(i + j) % 2]; row[row.length] = i + j; }
    for (let j = i & 1; j < first.length; j += 2) s += first[j];
  }
  return `${s} ${first.length}`;
};
same('inner loops', inner(rows(TWO, 1), N), '8640 62');

// through variables of functions around
const kept = rows(TWO, 1);
let now = kept[0];
const through = n => { let s = 0; for (let i = 0; i < n; i++) { const row = kept[i & 1]; row[i] = i; s += now[0] + now.length; row[0] = i; } return s; };
same('variables', `${through(N)} ${now.length}`, '1524 39');

// not for lists of another place
const apart = (r, l, n) => { let s = 0; for (let i = 0; i < n; i++) { const row = r[i & 1]; row[row.length] = l[i % l.length]; s += l[l.length - 1 - i % l.length]; } return s; };
same('others', apart(rows(TWO, 1), [ TWO, 3, 4, 5 ], N), 140);

console.log(failed.length ? failed.join('\n') : 'ok');
if (failed.length) throw new Error(failed.length + ' failed');
