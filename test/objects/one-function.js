// some functions of the language stand under several names
const any = x => JSON.parse(Math.random() > 2 ? '1' : 'null') ?? x;
const wrong = [];
const check = (what, a, b = true) => { if (a !== b) wrong.push(`${what}: ${String(a)}`); };

check('the same everywhere', Uint8Array.prototype.fill === Uint16Array.prototype.fill);
check('from', Uint8Array.from === Float64Array.from && Uint8Array.of === Int8Array.of);
check('other methods', Uint8Array.prototype.fill === Uint8Array.prototype.set, false);
check('of arrays', Uint8Array.prototype.fill === Array.prototype.fill, false);
check('from of arrays', Uint8Array.from === Array.from, false);
check('not the same', Uint8Array.prototype.fill !== Uint16Array.prototype.fill, false);
check('loosely', Uint8Array.prototype.fill == Uint16Array.prototype.fill);
check('found while running', any(Uint8Array.prototype).fill === any(Uint16Array.prototype).fill);
check('one of them known', Uint8Array.prototype.fill === any(Uint16Array.prototype.fill));
check('a list', [ Uint8Array.prototype.set, Uint8Array.prototype.fill ].indexOf(Uint16Array.prototype.fill), 1);
check('any list', any([ Uint8Array.prototype.set, Uint8Array.prototype.fill ]).includes(Uint16Array.prototype.fill));
check('Object.is', Object.is(Uint8Array.prototype.at, Int8Array.prototype.at));
const named = f => {
  switch (f) {
    case Uint8Array.prototype.set: return 'set';
    case Uint8Array.prototype.fill: return 'fill';
  }
  return 'other';
};
check('switch', named(any(Uint16Array.prototype.fill)) + named(Int8Array.prototype.set) + named(Array.prototype.fill), 'fillsetother');
const kept = Uint8Array.prototype.fill, later = any(Int32Array.prototype.fill);
check('kept', later === kept && (later === kept ? 'same' : 'other'), 'same');

check('toString', Uint8Array.prototype.toString === Array.prototype.toString && any(Uint8Array.prototype).toString === Array.prototype.toString);
check('numbers', Number.parseFloat === parseFloat && Number.parseInt === parseInt && any(Number).parseFloat === parseFloat && any(Number).parseInt === any(parseInt));
check('trim', String.prototype.trimLeft === String.prototype.trimStart && any(String.prototype).trimRight === String.prototype.trimEnd);
check('dates', Date.prototype.toGMTString === Date.prototype.toUTCString && any(Date.prototype).toGMTString === any(Date.prototype).toUTCString);
check('iterators', Set.prototype.keys === Set.prototype.values && Set.prototype[Symbol.iterator] === Set.prototype.keys && Map.prototype[Symbol.iterator] === Map.prototype.entries);
check('names', [ String.prototype.trimLeft, any(String.prototype).trimRight, Date.prototype.toGMTString, any(Number).parseInt, Set.prototype.keys ].map(f => f.name).join(), 'trimStart,trimEnd,toUTCString,parseInt,values');
check('called', [ ' a '.trimLeft(), any(' a ').trimRight(), new Date(0).toGMTString(), any(Number).parseFloat('1.5x'), Number.parseInt('12', 3), String(new Uint8Array([ 1, 2 ])), any(new Uint8Array([ 3, 4 ])).toString() ].join('|'), 'a | a|Thu, 01 Jan 1970 00:00:00 GMT|1.5|5|1,2|3,4');

// one of the names gets another function
const old = Number.parseFloat;
Number.parseFloat = x => old(x) + 1;
check('only one of them', Number.parseFloat('1') + parseFloat('1'), 3);
check('no longer the same', Number.parseFloat === parseFloat, false);
String.prototype.trimLeft = function () { return 'left'; };
check('the other is kept', any(' a').trimLeft() + any(' a').trimStart() + ' b'.trimLeft() + ' b'.trimStart(), 'leftaleftb');

if (wrong.length) throw new Error(wrong.join('\n'));
console.log('one function');
