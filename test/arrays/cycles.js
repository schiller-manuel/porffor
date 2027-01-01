// text of arrays that contain themselves, and subclasses made by Array.of
const same = (got, want, what) => {
  if (got !== want) throw new Error(`${what}: got ${String(got)}, expected ${String(want)}`);
};

const a = [ 1, 2 ];
a.push(a, 3);
same(String(a), '1,2,,3', 'contains itself');
same(a.join('-'), '1-2--3', 'join');
same(a.toLocaleString(), '1,2,,3', 'toLocaleString');
const b = [ a, 'b' ];
a.push(b);
same(a + '', '1,2,,3,,b', 'through another');
same(`${b}`, '1,2,,3,,b', 'from the other side');
same(String([ a, a ]), '1,2,,3,,b,1,2,,3,,b', 'twice next to each other');

const like = { length: 2, 0: 'x', join: Array.prototype.join, toString() { return this.join('+'); } };
like[1] = like;
same(String(like), 'x+', 'no array');
like[1] = [ like, 'y' ];
same(String(like), 'x+,y', 'no array, through an array');

// an element that joins the array around it
const outer = [ 1, { toString() { return `(${outer.join()}|${outer.length})`; } }, 2 ];
same(String(outer), '1,(|3),2', 'joined by an element');

// elements that throw leave nothing behind, whatever the depth of the try
let fail = true;
const thrower = { toString() { if (fail) throw new RangeError('no'); return 'fine'; } };
const c = [ 1, [ 2, thrower ] ];
const caught = f => {
  try {
    return f();
  } catch (e) {
    return e.message;
  }
};
const deeper = (n, f) => n === 0 ? f() : deeper(n - 1, f) + '';
for (let i = 0; i < 3; i++) {
  same(caught(() => String(c)), 'no', 'thrown');
  same(caught(() => caught(() => String(c)) + String(c)), 'no', 'thrown twice');
  same(deeper(20, () => caught(() => String(c))), 'no', 'thrown further down');
}
fail = false;
same(String(c), '1,2,fine', 'after a throw');
same(deeper(50, () => String(c)), '1,2,fine', 'after a throw, further down');
fail = true;
const d = [ 0 ];
d.push({ toString() { return caught(() => String(c)) + String(d) + '!'; } }, d);
same(String(d), '0,no!,', 'caught in an element');
same([ 1, { toLocaleString() { return caught(() => c.toLocaleString()); } } ].toLocaleString(), '1,no', 'caught in an element, toLocaleString');

const named = { toString() { return 'mine'; } };
same(named.toLocaleString() + [ named, 1 ].toLocaleString(), 'minemine,1', 'toLocaleString calls toString');
same(Object.prototype.toLocaleString.call(5) + Object.prototype.toLocaleString.call([ 1, 2 ]), '51,2', 'toLocaleString of others');

let nested = [ 'end' ];
for (let i = 0; i < 300; i++) nested = [ nested, i % 100 ];
same(String(nested).length, 3 + 300 + 3 * 10 + 3 * 90 * 2, 'deep');

class List extends Array {
  sum() { return this.reduce((x, y) => x + y, 0); }
}
same(typeof List.of, 'function', 'of of a subclass');
const list = List.of(1, 2, 3);
same(list instanceof List, true, 'made by the subclass');
same(list.sum() + ' ' + list.length, '6 3', 'elements');
same(List.of().length, 0, 'none');
same(List.from([ 4, 5 ]).sum(), 9, 'from');
console.log('ok');
