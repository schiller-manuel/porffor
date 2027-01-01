// an object as a key is asked for its text once for each read: also when nothing uses what is read, and when the element
// isn't what it was taken for
const said = [], from = JSON.parse('0');
let calls = 0;
const key = { toString() { calls++; return 1; } };
class Point { constructor(v) { this.v = v; } }

const unused = []; for (let i = from; i < 8; i++) unused[i] = i % 5 ? i : null;
function dropped() { unused[key]; return 1; }
for (let n = from; n < 5; n++) dropped();
said.push('unused ' + calls);

const points = []; for (let i = from; i < 8; i++) points[i] = i % 5 ? i % 4 ? new Point(i) : t => t : null;
function fields() {
  for (let i = 1; i > 0; i--) {
    said.push((points[key].v > null) + ' ' + calls);
    points.shift();
  }
}
calls = 0;
for (let n = from; n < 5; n++) try { fields(); } catch (e) { said.push(e.name + ' ' + calls); }

const mixed = []; for (let i = from; i < 9; i++) mixed[i] = i === 4 ? 'x' : i === 6 ? null : i * 2;
function numbers() {
  let s = 0;
  for (let i = 0; i < 2; i++) { s += mixed[key] * 2; mixed.shift(); }
  return s;
}
calls = 0;
for (let n = from; n < 4; n++) said.push(numbers() + ' ' + calls);

// the same with keys nobody knows
const any = x => JSON.parse(Math.random() > 2 ? '1' : 'null') ?? x, unknown = any({ toString() { calls++; return '1'; } });
const more = []; for (let i = from; i < 9; i++) more[i] = i === 4 ? 'x' : i === 6 ? null : i * 2;
function others() {
  let s = 0;
  for (let i = 0; i < 2; i++) { s += more[unknown] * 2; more.shift(); }
  return s;
}
calls = 0;
for (let n = from; n < 4; n++) said.push(others() + ' ' + calls);

const expected = 'unused 5;true 1;true 2;true 3;false 4;TypeError 5;12 2;NaN 4;20 6;60 8;12 2;NaN 4;20 6;60 8';
if (said.join(';') !== expected) throw new Error(said.join(';'));
console.log('OK');
