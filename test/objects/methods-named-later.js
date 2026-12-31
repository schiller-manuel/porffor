// what a method gives that got its name while the program ran: nothing is taken for what the language's gives
const zero = process.argv.length > 90 ? 1 : 0;
const later = zero ? 'x' : '';
const same = (name, got, expected) => { if (!Object.is(got, expected)) throw new Error(`${name}: got ${String(got)}, expected ${String(expected)}`); };
// what other engines give, or Porffor's error
const given = (name, f, expected) => {
  let got;
  try { got = f(); } catch (e) { if (/was given to an object by a name made at runtime$/.test(e.message)) return; throw e; }
  same(name, got, expected);
};
const values = JSON.parse(zero ? '[1]' : '[{"a":1},"abcxdef"]');
const o = values[zero], text = values[zero + 1];
const put = (parts, f) => { o[parts.join('') + later] = f; };
put([ 'sea', 'rch' ], () => 'text');
put([ 'ind', 'exOf' ], () => 1.5);
put([ 'last', 'IndexOf' ], () => -7);
put([ 'inc', 'ludes' ], () => 'yes');
put([ 'te', 'st' ], () => 1);
put([ 'jo', 'in' ], () => 3);

given('object: search', () => o.search('x') + 1, 'text1');
given('object: indexOf', () => o.indexOf('x') + 1, 2.5);
given('object: lastIndexOf', () => o.lastIndexOf('x') + 1, -6);
given('object: includes', () => o.includes('x') + '', 'yes');
given('object: test', () => o.test('x') + 1, 2);
given('object: join', () => o.join('x') + 1, 4);
put([ 'ind', 'exOf' ], () => -0);
given('object: indexOf, -0', () => o.indexOf('x'), -0);
put([ 'ind', 'exOf' ], () => 1e10);
given('object: indexOf, large', () => o.indexOf('x') + 1, 1e10 + 1);
put([ 'ind', 'exOf' ], () => NaN);
given('object: indexOf, NaN', () => o.indexOf('x') + 1, NaN);
put([ 'ind', 'exOf' ], () => 3);
given('object: indexOf, a number', () => o.indexOf('x') + 1, 4);

same('text: search', text.search('x') + 1, 4);
same('text: indexOf', text.indexOf('x') + 1, 4);
same('text: lastIndexOf', text.lastIndexOf('x') + 1, 4);
same('text: includes', text.includes('x') + '', 'true');
console.log('ok');
