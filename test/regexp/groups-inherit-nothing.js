// the groups of a match have no prototype
const check = (got, want, what) => { if (got !== want) throw new Error(what + ': got ' + String(got) + ', want ' + String(want)); };

{
  const { groups } = /(?<x>.)(?<y>z)?/.exec('ab');
  check(Object.getPrototypeOf(groups), null, 'prototype');
  check(groups.x, 'a', 'x');
  check(groups.y, undefined, 'y');
  check(groups.toString, undefined, 'toString');
  check('hasOwnProperty' in groups, false, 'in');
  check(Object.keys(groups).join(), 'x,y', 'keys');
}

for (const m of 'a1b2'.matchAll(/(?<letter>[a-z])(?<digit>\d)/g)) {
  check(Object.getPrototypeOf(m.groups), null, 'prototype of matchAll');
  check(m.groups.constructor, undefined, 'constructor');
  check(m.groups.letter + m.groups.digit, m[0], 'groups of matchAll');
}

{
  const { groups } = 'key=value'.match(/(?<constructor>\w+)=(?<__proto__>\w+)/);
  check(Object.getPrototypeOf(groups), null, 'prototype with __proto__');
  check(groups.constructor, 'key', 'constructor as a name');
  check(groups.__proto__, 'value', '__proto__ as a name');
}

console.log('ok');
