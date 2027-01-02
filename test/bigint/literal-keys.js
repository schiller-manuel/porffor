// BigInt literals as keys are their value in base 10
const is = (got, want, what) => { if (got !== want) throw new Error(`${what}: ${String(got)} instead of ${String(want)}`); };
const o = { 1n: 'a', 0x1Fn: 'b', 0b101n: 'c', 1_000n: 'd', 18446744073709551616n: 'e', 0n() { return 'f'; }, get 7n() { return 'g'; }, [9n]: 'h', async 8n() {}, *10n() { yield 'i'; } };
is(Object.keys(o).join(), '0,1,5,7,8,9,10,31,1000,18446744073709551616', 'keys');
is(o[1] + o['31'] + o[5n] + o[1000] + o['18446744073709551616'] + o[0]() + o[7] + o[9] + [ ...o[10]() ][0], 'abcdefghi', 'values');
is(o[0].name, '0', 'name of a method');
const { 1n: x, 31n: { length }, 77n: other = 'z', ...rest } = o;
is(x + length + other, 'a1z', 'destructuring');
is(Object.keys(rest).join(), '0,5,7,8,9,10,1000,18446744073709551616', 'the rest');
let y;
({ 5n: y } = o);
is(y, 'c', 'assignment');
class A { 1n = 'field'; static 2n = 'static'; 3n() { return 'method'; } get 4n() { return 'getter'; } set 4n(v) { this.v = v; } static 5n() { return 'static method'; } }
const a = new A;
a[4] = 6;
is([ a[1], A[2], a[3](), a[4], A[5](), a.v ].join(), 'field,static,method,getter,static method,6', 'class');
is(Object.getOwnPropertyNames(A.prototype).join(), '3,4,constructor', 'members');
const same = { 1n: 1, 1: 2, '1': 3 };
is(JSON.stringify(same), '{"1":3}', 'the same key');
console.log('ok');
