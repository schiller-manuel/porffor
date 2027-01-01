// integers whose first round is infinite
const check = (name, got, want) => { if (got !== want) throw new Error(`${name}: ${got}, not ${want}`); };
const P = JSON.parse('[0.5,0.25,3,5,0]');

function quotients(n) {
  let s = 0;
  for (let i = 0; i < n; i++) s += Math.min(90, Math.floor(70 / i));
  return s;
}
function negative(n) {
  let s = 0;
  for (let i = 0; i < n; i++) s += Math.max(-90, Math.ceil(-70 / i));
  return s;
}
function steps(x, n) {
  let s = 0, d = 0;
  for (let i = 0; i < n; i++) {
    s += Math.min(90, Math.trunc(7 / d));
    d += x;
  }
  return s;
}
function first(n) {
  let last = 0;
  for (let i = 0; i < n; i++) {
    last = Math.round(9 / i);
    if (last < 4) break;
  }
  return last;
}
check('quotients', quotients(P[2]), 195);
check('more', quotients(P[3]), 235);
check('none', quotients(P[4]), 0);
check('negative', negative(P[3]), -235);
check('steps', steps(P[0], P[2]), 111);
check('small steps', steps(P[1], P[3]), 148);
check('first', first(P[2]), 5);
check('later', first(P[3]), 3);
