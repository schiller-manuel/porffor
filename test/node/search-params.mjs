const said = [], say = (...a) => { said.push(a.map(x => x === null ? 'null' : typeof x === "bigint" ? x + "n" : typeof x === "object" ? JSON.stringify(x, (k, v) => typeof v === "bigint" ? v + "n" : v) : String(x)).join(' ')); };
const show = q => { const p = new URLSearchParams(q); return [ ...p ].map(([ k, v ]) => k + '=' + v).join(' & ') + ' #' + p.size; };
for (const q of [ '', '?', 'a=1&b=2&a=3', '?x=%20y+z&=5&k&&q=%F0%9F%98%80', 'ä=ö&%zz=1', 'a'.repeat(3000) + '=' + 'b'.repeat(70) ]) say(show(q).slice(0, 80), show(q).length);
const u = new URL('https://user@example.org:81/p/a?q=1&r=a%20b&q=2#frag');
say(u.searchParams.getAll('q').join(), u.searchParams.get('r'), u.searchParams.has('s'), [ ...u.searchParams.keys() ].join());
u.searchParams.append('new', 'ü&='); u.searchParams.delete('q'); say(u.href, u.search);
u.search = '?z=9&y'; say([ ...u.searchParams ].join('|'), String(u.searchParams));
say(show({ a: 1, b: null }), show([ [ 'k', 'v' ], [ 'k', 2 ] ]), show(new Map([ [ 'm', 'n' ] ])));
const p = new URLSearchParams('b=2&a=1&c=3'); p.sort(); say(p.toString()); p.set('a', 'x y'); p.forEach((v, k) => say(k, v));

const want = [
  ' #0 3',
  ' #0 3',
  'a=1 & b=2 & a=3 #3 18',
  "x= y z & =5 & k= & q=😀 #4 26",
  "ä=ö & %zz=1 #2 14",
  'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa 3074',
  '1,2 a b false q,r,q',
  'https://user@example.org:81/p/a?r=a+b&new=%C3%BC%26%3D#frag ?r=a+b&new=%C3%BC%26%3D',
  'z,9|y, z=9&y=',
  'a=1 & b=null #2 k=v & k=2 #2 m=n #1',
  'a=1&b=2&c=3',
  'a x y',
  'b 2',
  'c 3'
];
want.forEach((x, i) => { if (said[i] !== x) throw new Error(`line ${i + 1}: ${said[i]} instead of ${x}`); });
