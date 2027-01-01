// next of the iterators replaced by a function that does not know what it is given
function check(name, actual, expected) {
  if (!Object.is(actual, expected)) throw new Error(name + ': got ' + String(actual) + ', expected ' + String(expected));
}

const count = m => {
  let n = 0;
  for (const k of m.keys()) n++;
  for (const v of m.values()) n += 10;
  for (const [ k, v ] of m.entries()) n += 100;
  return n;
};
const map = new Map([ [ 1, 2 ], [ 3, 4 ] ]);
check('before', count(map), 222);

const put = (object, name, value) => { object[name] = value; };
const [ above ] = [ map.keys() ].map(Object.getPrototypeOf), { next } = above;
let steps = 0;
put(above, 'next', function () { return ++steps === 2 ? { done: true } : next.call(this); });
check('replaced', count(map), 221);
check('steps', steps, 8);
put(above, 'next', next);
check('put back', count(map), 222);
check('no more steps', steps, 8);

console.log('ok');
