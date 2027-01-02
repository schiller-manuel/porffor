// a list with the constructor of a subclass next to constructors that don't matter
const failed = [];
const same = (name, got, want) => {
  const a = String(got), b = String(want);
  if (a !== b) failed.push(`${name}: ${a} instead of ${b}`);
};

function Old() {}
function Base() {}
Old.prototype = Object.create(Base.prototype);
Old.prototype.constructor = Old;
function Literal() {}
Literal.prototype = { constructor: Literal };

class List extends Array {}
const ordinary = [ 1, 2, 3 ], own = [ 1, 2, 3 ], copied = [ 1, 2, 3 ], old = [ 1, 2, 3 ];
own.constructor = List;
Object.assign(copied, Object.create(null, { constructor: { value: List, enumerable: true } }));
old.constructor = Old;

const kinds = x => [ x.map(y => y + 1) instanceof List, x.filter(y => y > 1) instanceof List ];
same('unknown lists', [ ordinary, own, copied, old ].map(kinds).join(' '), 'false,false true,true true,true false,false');
same('ordinary', [ ordinary.map(y => y + 1) instanceof List, ordinary.filter(y => y > 1) instanceof List ], 'false,false');
same('own', [ own.map(y => y + 1) instanceof List, own.filter(y => y > 1) instanceof List ], 'true,true');
same('copied', [ copied.map(y => y + 1) instanceof List, copied.filter(y => y > 1) instanceof List ], 'true,true');
same('old', [ old.map(y => y + 1) instanceof List, old.filter(y => y > 1) instanceof List ], 'false,false');
same('values', [ own.map(y => y + 1), copied.filter(y => y > 1), old.map(y => y * 2) ].join(' '), '2,3,4 2,3 2,4,6');
same('constructors', [ new Old().constructor === Old, new Literal().constructor === Literal ], 'true,true');

if (failed.length > 0) {
  console.log(failed.join('\n'));
  process.exit(1);
}
