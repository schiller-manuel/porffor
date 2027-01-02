// own properties of functions survive garbage collection and stay with their function
const check = (got, want, what) => {
  if (got !== want) throw new Error(what + ': got ' + String(got) + ', want ' + String(want));
};

const make = i => {
  const f = function () { return i; };
  f.tag = i;
  return f;
};

const kept = [];
let garbage = 0;
for (let i = 0; i < 200000; i++) {
  const f = make(i);
  f.prototype.id = i;
  if (i % 2000 === 0) kept.push(f);
  if (new f().id !== i) throw new Error('prototype of function ' + i);
  garbage += [ i, i + 1, i + 2 ].length;
}
check(garbage, 600000, 'garbage');

for (let i = 0; i < kept.length; i++) {
  const f = kept[i];
  check(f(), i * 2000, 'call');
  check(f.tag, i * 2000, 'own property');
  check(f.prototype.id, i * 2000, 'prototype property');
  check(f.prototype.constructor, f, 'constructor');
  check(new f() instanceof f, true, 'instanceof');
}

function top() {}
check(Object.keys(top).length, 0, 'no own keys');
top.a = 1;
check(top.a, 1, 'property of a top-level function');
const proto = top.prototype;
check(proto === top.prototype, true, 'same prototype object');
top.prototype = { b: 2 };
check(new top().b, 2, 'replaced prototype');
delete top.a;
check('a' in top, false, 'deleted property');
check(top.name, 'top', 'name');
check(top.length, 0, 'length');
