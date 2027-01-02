// the functions of what goes over maps and sets can be replaced
const n = process.argv.length > 5 ? 2 : 1;
const is = (x, y, what) => { if (x !== y) throw new Error(`${what}: ${x} instead of ${y}`); };
const overMap = () => { const it = new Map([ [ 1, 'a' ], [ 2, 'b' ], [ n + 2, 'c' ] ]).keys(); it.next(); return it; };
const overSet = () => { const it = new Set([ 1, 2, n + 2 ]).values(); it.next(); return it; };

for (const [ name, over ] of [ [ 'map', overMap ], [ 'set', overSet ] ]) {
  const proto = Object.getPrototypeOf(over()), { next } = proto;
  is([ ...over() ].join(), '2,3', name + ', as it was');
  proto.next = function () { const r = next.call(this); return r.done ? r : { value: r.value * 10, done: false }; };
  is([ ...over() ].join(), '20,30', name + ', another next');
  let sum = 0;
  for (const x of over()) sum += x;
  is(sum, 50, name + ', in a loop');
  proto.next = next;
  is([ ...over() ].join(), '2,3', name + ', put back');

  proto.step = function () { return this.next().value; };
  is(over().step(), 2, name + ', one more function');
  delete proto.step;
  is(typeof over().step, 'undefined', name + ', without it');
}

for (const over of [ overMap, overSet ]) {
  let returned = 0;
  Object.prototype.return = function () { returned++; return {}; };
  for (const x of over()) break;
  const [ first ] = over();
  for (const x of over()) ;
  delete Object.prototype.return;
  is(first + ' ' + returned, '2 2', 'a return all objects have');
}
