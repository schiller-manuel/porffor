// next and return that the program puts on the iterators of sets and maps are called by union and the others
const equal = (x, y, what) => { if (x !== y) throw new Error(`${what}: ${x} instead of ${y}`); };
let log = [];
const said = () => { const text = log.join(' '); log = []; return text; };
const list = s => { let text = ''; s.forEach(x => { text += (text && ',') + x; }); return text; };
const a = new Set(JSON.parse('[1,2,3]')), b = new Set(JSON.parse('[3,2]')), c = new Set(JSON.parse('[4,1]')), m = new Map(JSON.parse('[[2,0],[4,0]]'));
const all = what => {
  equal(list(a.union(c)), '1,2,3,4', what); equal(list(a.intersection(b)), '3,2', what); equal(list(a.difference(m)), '1,3', what); equal(list(a.symmetricDifference(m)), '1,3,4', what);
  equal(`${a.isSubsetOf(b)} ${a.isSupersetOf(b)} ${a.isSupersetOf(c)} ${a.isDisjointFrom(b)} ${b.isSubsetOf(a)}`, 'false true false false true', what);
};
all('as they are'); equal(said(), '', 'nobody asked');

const ofSets = Object.getPrototypeOf(new Set().keys()), ofMaps = Object.getPrototypeOf(new Map().keys()), next = ofSets.next, mapNext = ofMaps.next;
ofSets.next = function () { log.push('next'); return next.call(this); };
all('with another next'); equal(said().length, 'next'.length * 11 + 10, 'next of sets');
ofSets.next = next;
all('with next again'); equal(said(), '', 'next again');
ofMaps.next = function () { log.push('map next'); return mapNext.call(this); };
all('with another next of maps'); equal(said().length, 'map next'.length * 6 + 5, 'next of maps');
ofMaps.next = mapNext;
all('with this again'); equal(said(), '', 'this again');

// an iterator that is left early is told
const above = Object.getPrototypeOf(ofSets);
above.return = function () { log.push('return'); return {}; };
all('with return'); equal(said(), 'return return', 'return');
equal(a.isDisjointFrom(m), false, 'maps with return'); equal(said(), 'return', 'return of maps');
delete above.return;
all('without return'); equal(said(), '', 'without return');

// changed while one is asked for its members
const own = new Set([ 7, 8 ]);
Object.defineProperty(own, 'size', { get() { ofSets.next = function () { log.push('own next'); return next.call(this); }; return 2; } });
equal(list(a.union(own)), '1,2,3,7,8', 'changed while asked'); equal(said(), 'own next own next own next', 'the new next');
ofSets.next = next;

console.log('ok');
