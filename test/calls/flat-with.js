// a name in with can be the object's
const X = { a: 1 }, Y = { a: 2 };
let seen;
with ({ X: { a: 'inner' } }) { seen = X.a + Y.a; Y.a = 3; X.a = 'changed'; }
if (seen !== 'inner2' || X.a !== 1 || Y.a !== 3) throw new Error('with does not hide the object');
