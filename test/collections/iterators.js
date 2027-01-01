// iterators of arrays, maps, sets and strings step in c, also in loops, spread, patterns, yield* and Array.from
function check(name, actual, expected) {
  if (!Object.is(actual, expected)) throw new Error(name + ': got ' + String(actual) + ', expected ' + String(expected));
}

const text = v => typeof v === 'string' ? '"' + v + '"' : typeof v === 'bigint' ? v + 'n' : Object.is(v, -0) ? '-0' :
  Array.isArray(v) ? '[' + v.map(text).join(' ') + ']' : typeof v === 'object' && v !== null ? '{' + Object.keys(v) + '}' : String(v);

let seed = 4242;
const random = n => { seed = (Math.imul(seed, 1103515245) + 12345) & 0x7fffffff; return (seed >>> 8) % n; };

// every way to use an iterator up gives the same values
function* through(it) { yield* it; }
const byHand = it => {
  const out = [];
  for (let r = it.next(); !r.done; r = it.next()) out.push(r.value);
  return out;
};
const ways = {
  loop: it => { const out = []; for (const x of it) out.push(x); return out; },
  spread: it => [ ...it ],
  'spread between': it => [ 1, ...it, 2 ].slice(1, -1),
  'spread in a call': it => ((...args) => args)(...it),
  from: it => Array.from(it),
  'from with a function': it => Array.from(it, (x, i) => [ x, i ]).map((x, i) => { check('index', x[1], i); return x[0]; }),
  rest: it => { const [ ...rest ] = it; return rest; },
  'some and rest': it => { const [ a, , b = 'none', ...rest ] = it; return [ a, b, ...rest ]; },
  'yield*': it => byHand(through(it)),
  next: it => byHand(it[Symbol.iterator]()),
  'next and a loop': it => {
    const out = [];
    it = it[Symbol.iterator]();
    for (let i = 0; i < 2; i++) {
      const r = it.next();
      if (!r.done) out.push(r.value);
    }
    for (const x of it) { out.push(x); break; }
    return out.concat([ ...it ]);
  }
};

const same = (name, make, expected) => {
  for (const way in ways) {
    let list = expected;
    if (way === 'some and rest') list = [ expected[0], expected.length > 2 && expected[2] !== undefined ? expected[2] : 'none', ...expected.slice(3) ];
    check(name + ', ' + way, text(ways[way](make())), text(list));
  }
};

const wide = '\u2713';
const values = [ 0, -0, 1.5, NaN, 'a', '', wide, 'longer text', true, null, undefined, 7n, -(2n ** 80n), { x: 1 }, [ 1, 2 ], 'last' ];
for (const count of [ 0, 1, 2, 3, 4, 5, values.length ]) {
  const array = values.slice(0, count), map = new Map(), set = new Set();
  const pairs = [], keys = [], indexes = [], twice = [];
  for (let i = 0; i < count; i++) {
    map.set(values[i], i % 3 ? i : values[i]);
    set.add(values[i]);
    pairs.push([ i, values[i] ]);
    indexes.push(i);
  }
  // +0 and -0 are one key
  const list = array.filter((x, i) => i !== 1), mapped = list.map(x => map.get(x));
  for (const x of list) twice.push([ x, x ]), keys.push([ x, map.get(x) ]);

  same(count + ' values', () => array.values(), array);
  same(count + ' items', () => array[Symbol.iterator](), array);
  same(count + ' in an array', () => array, array);
  same(count + ' keys', () => array.keys(), indexes);
  same(count + ' entries', () => array.entries(), pairs);
  same(count + ' in a map', () => map, keys);
  same(count + ' map entries', () => map.entries(), keys);
  same(count + ' map keys', () => map.keys(), list);
  same(count + ' map values', () => map.values(), mapped);
  same(count + ' in a set', () => set, list);
  same(count + ' set values', () => set.values(), list);
  same(count + ' set keys', () => set.keys(), list);
  same(count + ' set entries', () => set.entries(), twice);
}

// strings step by code points
for (const [ string, chars ] of [
  [ '', [] ], [ 'abc', [ 'a', 'b', 'c' ] ], [ 'h\xe9\xff\0', [ 'h', '\xe9', '\xff', '\0' ] ], [ wide + 'ab', [ wide, 'a', 'b' ] ],
  [ (wide + 'ab').slice(1), [ 'a', 'b' ] ], [ 'a\u{1f600}b\u{1f601}', [ 'a', '\u{1f600}', 'b', '\u{1f601}' ] ],
  [ '\ud83d', [ '\ud83d' ] ], [ '\ude00\ud83d', [ '\ude00', '\ud83d' ] ], [ 'x\ud83d\ud83d\ude00\ude00', [ 'x', '\ud83d', '\u{1f600}', '\ude00' ] ]
]) {
  same(text(string), () => string, chars);
  same('iterator of ' + text(string), () => string[Symbol.iterator](), chars);
}

// holes read through prototypes, also when they are past what was ever written
const holes = [ 1, , 3 ];
holes.length = 6;
same('holes', () => holes.values(), [ 1, undefined, 3, undefined, undefined, undefined ]);
same('entries of holes', () => holes.entries(), [ [ 0, 1 ], [ 1, undefined ], [ 2, 3 ], [ 3, undefined ], [ 4, undefined ], [ 5, undefined ] ]);
let reads = 0;
Object.defineProperty(Array.prototype, 4, { configurable: true, get() { reads++; return 'inherited ' + this.length; } });
check('inherited', text([ ...holes.values() ]), '[1 undefined 3 undefined "inherited 6" undefined]');
check('inherited entry', text([ ...holes.entries() ][4]), '[4 "inherited 6"]');
check('inherited reads', reads, 2);
check('keys', text([ ...holes.keys() ]), '[0 1 2 3 4 5]');
check('keys read nothing', reads, 2);
delete Array.prototype[4];

const log = [];
const accessors = [ 'a', 'b', 'c' ];
Object.defineProperty(accessors, 1, { get() { log.push('get'); return 'got'; } });
check('accessors', text([ ...accessors.entries(), ...accessors.values() ]), '[[0 "a"] [1 "got"] [2 "c"] "a" "got" "c"]');
check('accessor reads', log.length, 2);

// other sources
same('typed array', () => new Uint8Array([ 1, 2, 300, 4 ]).values(), [ 1, 2, 44, 4 ]);
same('typed array entries', () => new Float64Array([ 1.5, -0 ]).entries(), [ [ 0, 1.5 ], [ 1, -0 ] ]);
same('typed array keys', () => new Int16Array(3).keys(), [ 0, 1, 2 ]);
same('array-like', () => Array.prototype.values.call({ length: '3', 0: 'a', 2: 'c', 3: 'd' }), [ 'a', undefined, 'c' ]);
same('array-like entries', () => Array.prototype.entries.call({ length: 2, 1: 'b' }), [ [ 0, undefined ], [ 1, 'b' ] ]);
class List extends Array {}
same('subclass', () => List.from([ 1, 2, 3, 4 ]).values(), [ 1, 2, 3, 4 ]);

// an array that changes meanwhile
const growing = [ 1, 2 ], seen = [];
for (const [ i, x ] of growing.entries()) {
  seen.push(i + ':' + x);
  if (growing.length < 40) growing.push(x * 2, i);
}
check('growing', seen.length + ' ' + seen.slice(0, 6), '40 0:1,1:2,2:2,3:0,4:4,5:1');
const shrinking = [ 1, 2, 3, 4, 5, 6 ], left = [];
for (const x of shrinking.values()) left.push(x), shrinking.pop();
check('shrinking', left.join(), '1,2,3');
const ended = [ 1 ].values(), list = [ 1 ], endedList = list.values();
endedList.next(), check('ended', endedList.next().done, true);
list.push(2);
check('stays ended', text([ ...endedList ]) + endedList.next().done + endedList.next().value, '[]trueundefined');
check('closed loops leave an iterator usable', (() => { for (const x of ended) return x; })() + text([ ...ended ]), '1[]');

// maps and sets that change meanwhile, compared with a list where deleted entries stay
for (let round = 0; round < 60; round++) {
  const map = new Map(), set = new Set(), entries = [], open = [];
  for (let step = 0; step < 120; step++) {
    const key = random(20 + round), k = key & 1 ? 'key ' + key : key, at = entries.findIndex(e => e !== null && e[0] === k);
    switch (random(12)) {
      case 0: case 1: case 2: case 3:
        map.set(k, step), set.add(k);
        if (at < 0) entries.push([ k, step ]);
          else entries[at][1] = step;
        break;
      case 4: case 5: case 6:
        check('delete', map.delete(k) && set.delete(k), at >= 0);
        if (at >= 0) entries[at] = null;
        break;
      case 7:
        if (random(6) === 0) {
          map.clear(), set.clear();
          for (let i = 0; i < entries.length; i++) entries[i] = null;
        }
        break;
      case 8:
        open.push({ at: 0, over: false, its: [ map.entries(), map.keys(), map.values(), set.values(), set.entries(), map[Symbol.iterator]() ] });
        break;
      default:
        if (open.length === 0) break;
        const one = open[random(open.length)], how = random(4);
        const want = [];
        while (!one.over && (how === 0 || want.length === 0)) {
          while (one.at < entries.length && entries[one.at] === null) one.at++;
          if (one.at === entries.length) one.over = true;
            else want.push([ ...entries[one.at++] ]);
        }
        const wants = [ want, want.map(e => e[0]), want.map(e => e[1]), want.map(e => e[0]), want.map(e => [ e[0], e[0] ]), want ];
        for (let i = 0; i < 6; i++) {
          const it = one.its[i], got = [];
          if (how === 0) got.push(...it);
            else if (how === 1) { for (const x of it) { got.push(x); break; } }
            else if (how === 2) { const [ x = 'none' ] = it; if (x !== 'none') got.push(x); }
            else { const r = it.next(); check('done', r.done, want.length === 0); if (!r.done) got.push(r.value); }
          check('round ' + round + ' step ' + step + ' iterator ' + i, text(got), text(wants[i]));
        }
    }
  }
}

// results of next and entries are fresh objects
const two = new Map([ [ 'a', 1 ], [ 'b', 2 ] ]).entries();
const first = two.next(), second = two.next();
check('fresh results', first !== second && first.value !== second.value, true);
first.value.push('more'), first.done = 'changed';
check('second result', text(second.value) + second.done + Object.keys(second), '["b" 2]falsevalue,done');
check('result properties', JSON.stringify(Object.getOwnPropertyDescriptors([ 5 ].values().next())),
  '{"value":{"value":5,"writable":true,"enumerable":true,"configurable":true},"done":{"value":false,"writable":true,"enumerable":true,"configurable":true}}');

// yield* over generators, built-in iterators and primitives, with values sent in, throw and return
{
  const log = [];
  function* inner(name) {
    try {
      log.push(name + ' got ' + (yield name + 1));
      yield name + 2;
    } finally {
      log.push(name + ' closed');
    }
    return name + ' result';
  }
  function* outer(sources) {
    for (const source of sources) log.push('end ' + (yield* source));
    return 'all';
  }
  Boolean.prototype[Symbol.iterator] = function* () { yield this.valueOf(); };

  const it = outer([ inner('a'), [ 1, 2 ].values(), false, new Map([ [ 3, 4 ] ]).keys(), true, inner('b'), 'x' ]);
  const steps = [];
  for (let i = 0; i < 12; i++) {
    const { value, done } = it.next('sent ' + i);
    steps.push(value + ' ' + done);
  }
  check('delegated', steps.join(), 'a1 false,a2 false,1 false,2 false,false false,3 false,true false,b1 false,b2 false,x false,all true,undefined true');
  check('delegated log', log.join(), 'a got sent 1,a closed,end a result,end undefined,end undefined,end undefined,end undefined,b got sent 8,b closed,end b result,end undefined');

  log.length = 0;
  const left = outer([ inner('c'), inner('d') ]);
  left.next();
  check('delegated return', JSON.stringify([ left.return('early'), left.next() ]) + log, '[{"value":"early","done":true},{"done":true}]c closed');

  const thrown = outer([ [ 1, 2 ].values() ]);
  thrown.next();
  let caught;
  try { thrown.throw(new Error('mine')); } catch (e) { caught = e; }
  check('delegated throw', caught instanceof TypeError && thrown.next().done, true);
  delete Boolean.prototype[Symbol.iterator];
}

// closing, and values the collector has to find
const it = new Set([ 1, 2, 3 ]).values();
try {
  for (const x of it) if (x === 2) throw new Error('left');
} catch (e) { check('thrown', e.message, 'left'); }
check('after a throw', text([ ...it ]), '[3]');
try {
  Array.from([ 1, 2, 3 ].values(), x => { if (x === 2) throw new Error('mapped'); });
} catch (e) { check('thrown in from', e.message, 'mapped'); }
const many = new Map();
for (let i = 0; i < 3000; i++) many.set('key ' + i, { i });
for (let n = 0; n < 5; n++) {
  let sum = 0;
  for (const [ i, [ k, o ] ] of [ ...many.entries() ].entries()) sum += k.length + o.i - i;
  for (const o of Array.from(many.values())) sum += o.i;
  check('many', sum, 22890 + 4498500);
}

class Custom { constructor() { this.made = true; } }
const custom = Array.from.call(Custom, new Set([ 'x', 'y' ]).values());
check('other constructor', custom.made + ' ' + custom.length + custom[0] + custom[1], 'true 2xy');

// replaced methods: a loop asks for [Symbol.iterator] and next once, and for return when it is left early
const arrayProto = Object.getPrototypeOf([].values()), mapProto = Object.getPrototypeOf(new Map().values());
const setProto = Object.getPrototypeOf(new Set().values()), shared = Object.getPrototypeOf(arrayProto);
const patched = (name, object, key, descriptor, run, expected) => {
  const old = Object.getOwnPropertyDescriptor(object, key);
  log.length = 0;
  Object.defineProperty(object, key, { configurable: true, ...descriptor });
  let result;
  try {
    result = text(run());
  } finally {
    if (old) Object.defineProperty(object, key, old);
      else delete object[key];
  }
  check(name, result + ' ' + log.join(), expected);
};
const abc = () => [ 'a', 'b', 'c' ].values(), abcMap = () => new Map([ [ 'a', 1 ], [ 'b', 2 ], [ 'c', 3 ] ]).keys(), abcSet = () => new Set('abc').values();
const leave = it => { for (const x of it) if (x === 'b') return x; };
for (const [ name, proto, make ] of [ [ 'array', arrayProto, abc ], [ 'map', mapProto, abcMap ], [ 'set', setProto, abcSet ] ]) {
  const next = proto.next;
  const logged = { writable: true, value: function() { log.push('next'); return next.call(this); } };
  for (const way of [ 'loop', 'spread', 'from', 'from with a function', 'rest', 'yield*' ]) {
    const want = '["a" "b" "c"] ';
    check(name + ' before, ' + way, text(ways[way](make())), want.trim());
    patched(name + ' next, ' + way, proto, 'next', logged, () => ways[way](make()), want + 'next,next,next,next');
    patched(name + ' next getter, ' + way, proto, 'next', { get() { log.push('get'); return next; } }, () => ways[way](make()), want + 'get');
    patched(name + ' own iterator, ' + way, proto, Symbol.iterator, { value() { log.push('iterator'); return [ 1, 2 ].values(); } }, () => ways[way](make()), '[1 2] iterator');
    patched(name + ' Iterator.prototype, ' + way, shared, Symbol.iterator, { value() { log.push('iterator'); return this; } }, () => ways[way](make()), want + 'iterator');
    patched(name + ' return, ' + way, proto, 'return', { value() { log.push('return'); return {}; } }, () => ways[way](make()), want);
  }

  patched(name + ' left', proto, 'return', { value() { log.push('return'); return {}; } }, () => leave(make()), '"b" return');
  patched(name + ' left, Iterator.prototype', shared, 'return', { value() { log.push('return'); return {}; } }, () => leave(make()), '"b" return');
  patched(name + ' left, Object.prototype', Object.prototype, 'return', { value() { log.push('return'); return {}; } }, () => leave(make()), '"b" return');
  patched(name + ' left, a getter', proto, 'return', { get() { log.push('get'); } }, () => leave(make()), '"b" get');
  patched(name + ' pattern', proto, 'return', { value() { log.push('return'); return {}; } }, () => { const [ a, b ] = make(); return a + b; }, '"ab" return');

  // methods replaced while a loop runs
  patched(name + ' next during a loop', proto, 'next', { writable: true, value: next }, () => {
    const out = [];
    for (const x of make()) {
      out.push(x);
      proto.next = () => { throw new Error('not asked for again'); };
    }
    return out;
  }, '["a" "b" "c"] ');
  patched(name + ' return during a loop', proto, 'return', { writable: true, value: undefined }, () => {
    for (const x of make()) {
      proto.return = () => { log.push('late'); return {}; };
      if (x === 'b') return x;
    }
  }, '"b" late');

  // methods of one iterator
  const own = (key, value) => { const it = make(); log.length = 0; it[key] = value; return it; };
  check(name + ' own next', text(ways.spread(own('next', function() { log.push('own'); return next.call(this); }))) + log, '["a" "b" "c"]own,own,own,own');
  check(name + ' own return', leave(own('return', () => { log.push('own'); return {}; })) + log, 'bown');
  check(name + ' own [Symbol.iterator]', text(ways.loop(own(Symbol.iterator, () => [ 7 ].values()))), '[7]');
  const other = make();
  Object.setPrototypeOf(other, { next: () => ({ done: true }), [Symbol.iterator]() { return this; } });
  check(name + ' other prototype', text(ways.spread(other)) + text(ways.loop(other)), '[][]');
  check(name + ' after all', text(ways.spread(make())) + leave(make()), '["a" "b" "c"]b');
}
const parent = Object.getPrototypeOf(mapProto);
Object.setPrototypeOf(mapProto, { [Symbol.iterator]() { return [ 'other' ].values(); } });
check('other parent', text([ ...abcMap() ]), '["other"]');
Object.setPrototypeOf(mapProto, parent);
check('parent again', text([ ...abcMap() ]), '["a" "b" "c"]');

for (const wrong of [ () => mapProto.next.call(new Set().values()), () => arrayProto.next.call({}), () => setProto.next.call(new Map().keys()) ]) {
  let error = '';
  try { wrong(); } catch (e) { error = e.name; }
  check('wrong receiver', error, 'TypeError');
}

console.log('ok');
