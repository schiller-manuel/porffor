// spreads and Array.from read holes from the prototypes (in a file of its own: it makes every array a general one)
function check(name, actual, expected) {
  if (!Object.is(actual, expected)) throw new Error(name + ': got ' + String(actual) + ', expected ' + String(expected));
}
const three = Math.random() < 2 ? 3 : 0;

const gaps = [ 1, , three ], list = [];
for (let i = 0; i < three; i++) list[i * 2] = i;
Object.prototype[1] = 'inherited';
const filled = [ ...gaps ], from = Array.from(gaps), values = [ ...gaps.values() ], around = [ 0, ...list, ...gaps, 'end' ];
delete Object.prototype[1];
check('inherited', [ filled, from, values ].map(x => x.join()).join(' '), '1,inherited,3 1,inherited,3 1,inherited,3');
check('own ones', [ 0, 1, 2 ].map(i => Object.hasOwn(filled, i) && Object.hasOwn(from, i)).join(), 'true,true,true');
check('around', around.join(), '0,0,inherited,1,,2,1,inherited,3,end');
check('afterwards', [ ...gaps ].join(), '1,,3');

console.log('ok');
