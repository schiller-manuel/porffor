// generators step without a try of their own: what they throw, how they end and what they are sent
const check = (name, got, want) => {
  if (got !== want) throw new Error(name + ': ' + got + ', not ' + want);
};
const log = [];
const logged = () => log.splice(0).join(' ');
const attempt = f => {
  try {
    return f();
  } catch (e) {
    return e instanceof Error ? e.constructor.name : 'thrown ' + String(e);
  }
};

function* count(n) { for (let i = 0; i < n; i++) yield i; }
function* fails(at) {
  for (let i = 0; ; i++) {
    if (i === at) throw 'e' + at;
    yield i;
  }
}
const unknown = [ count, x => [ x ], x => new Set([ x ]) ];

// all ways to walk one
{
  let sum = 0;
  for (const x of count(5)) sum += x;
  check('loop', sum, 10);
  sum = 0;
  for (const x of unknown[0](5)) sum += x;
  check('loop over what may be one', sum, 10);
  check('spread', [ 7, ...count(3), 8 ].join(), '7,0,1,2,8');
  check('arguments', Math.max(...count(6)), 5);
  const [ a, b, ...rest ] = count(5);
  check('pattern', [ a, b, rest.length, rest[2] ].join(), '0,1,3,4');
  check('from', Array.from(count(4), x => x * 2).join(), '0,2,4,6');
  check('set', new Set(count(4)).size, 4);
  const g = count(2);
  check('next', JSON.stringify([ g.next(), g.next(), g.next(), g.next() ]), '[{"value":0,"done":false},{"value":1,"done":false},{"done":true},{"done":true}]');
  check('nothing', [ ...count(0) ].length, 0);
  for (const x of g) check('nothing left', x, 'no value');
  check('nothing left to spread', [ ...g ].length, 0);
}

// what comes back at the end
{
  function* ends() { yield 1; return 'end'; }
  function* outer() { log.push(yield* ends()); return yield* ends(); }
  const g = outer();
  check('ends', [ g.next().value, g.next().value ].join(), '1,1');
  const last = g.next();
  check('its result', last.value + last.done + logged(), 'endtrueend');
  check('not the result', [ ...outer() ].join() + logged(), '1,1end');
}

// errors leave it for good
{
  const g = fails(2);
  const seen = [];
  check('thrown out of a loop', attempt(() => { for (const x of g) seen.push(x); }), 'thrown e2');
  check('up to there', seen.join(), '0,1');
  check('done after it', JSON.stringify(g.next()), '{"done":true}');
  check('thrown out of a spread', attempt(() => [ ...fails(3) ]), 'thrown e3');
  check('thrown out of a pattern', attempt(() => { const [ a, b, c ] = fails(1); return a + b + c; }), 'thrown e1');
  check('thrown out of next', attempt(() => fails(0).next()), 'thrown e0');
  check('thrown out of from', attempt(() => Array.from(fails(1))), 'thrown e1');
  const early = count(3);
  check('throw before it starts', attempt(() => early.throw('early')), 'thrown early');
  check('never started', [ ...early ].length, 0);
}

// a try inside or outside, at every level
{
  function* guards(at) {
    try {
      for (const x of fails(at)) yield x;
    } catch (e) {
      yield 'caught ' + e;
    } finally {
      log.push('left');
    }
    yield 'more';
  }
  check('caught inside', [ ...guards(1) ].join() + ' ' + logged(), '0,caught e1,more left');
  function* passes(at) {
    try {
      yield* fails(at);
    } finally {
      log.push('passed');
    }
  }
  check('passed on', attempt(() => [ ...passes(2) ]) + ' ' + logged(), 'thrown e2 passed');
  function* deep(n) {
    try {
      if (n === 0) {
        yield 'bottom';
        throw 'up';
      }
      if (n & 1) for (const x of deep(n - 1)) yield x;
        else yield* deep(n - 1);
    } finally {
      log.push(n);
    }
  }
  const seen = [];
  check('through all levels', attempt(() => { for (const x of deep(5)) seen.push(x); }) + ' ' + logged() + ' ' + seen, 'thrown up 0 1 2 3 4 5 bottom');
  check('closed at all levels', attempt(() => { for (const x of deep(5)) return x; }) + ' ' + logged(), 'bottom 0 1 2 3 4 5');
  function* chain(n) { if (n === 0) throw 'far'; for (const x of chain(n - 1)) yield x; }
  check('from far below', attempt(() => { for (const x of chain(60)) log.push(x); }), 'thrown far');

  function* tries() {
    for (let i = 0; i < 3; i++) {
      try {
        if (i === 1) throw 'one';
        yield i;
      } catch (e) {
        yield e;
        try {
          throw 'two';
        } catch (e) {
          yield e;
        }
      }
    }
    throw 'three';
  }
  const all = [];
  check('several tries', attempt(() => { for (const x of tries()) all.push(x); }) + ' ' + all.join(), 'thrown three 0,one,two,2');
}

// functions with a try called from one, and errors out of functions
{
  const safe = f => { try { return f(); } catch (e) { return 'safe ' + e; } };
  const throws = x => { throw x; };
  function* calls() {
    yield safe(() => throws('a'));
    yield safe(() => [ ...fails(1) ]);
    yield safe(() => { for (const x of count(3)) if (x === 1) throws('b' + x); });
    yield safe(() => { for (const x of fails(5)) for (const y of fails(1)) log.push(x + y); });
    throws('c');
  }
  const seen = [];
  check('out of a call', attempt(() => { for (const x of calls()) seen.push(x); }) + ' ' + seen.join() + ' ' + logged(), 'thrown c safe a,safe e1,safe b1,safe e1 0');
}

// open loops are closed from the inside out
{
  const own = name => ({
    [Symbol.iterator]() { return this; },
    next() { return { value: name, done: false }; },
    return() { log.push('close ' + name); return {}; }
  });
  function* walks(name) {
    for (const x of own(name + '1')) for (const y of own(name + '2')) yield x + y;
  }
  function* throwsIn() {
    for (const x of own('t')) for (const y of walks('w')) throw x + y;
  }
  check('loops in generators', attempt(() => { for (const x of own('o')) for (const y of throwsIn()) log.push(x + y); }) + ' ' + logged(), 'thrown tw1w2 close w2 close w1 close t close o');
  check('left by a break', attempt(() => { for (const x of walks('b')) { log.push(x); break; } }) + ' ' + logged(), 'undefined b1b2 close b2 close b1');
  check('left by an error', attempt(() => { for (const x of walks('b')) throw x; }) + ' ' + logged(), 'thrown b1b2 close b2 close b1');

  const angry = { [Symbol.iterator]() { return this; }, next() { return { value: 1, done: false }; }, return() { log.push('angry'); throw 'closing'; } };
  function* angrily() { for (const x of angry) yield x; }
  check('errors of closing are dropped', attempt(() => { for (const x of angrily()) throw 'first'; }) + ' ' + logged(), 'thrown first angry');
  check('unless nothing was thrown', attempt(() => { for (const x of angrily()) break; }) + ' ' + logged(), 'thrown closing angry');
  function* inside() { for (const x of angry) throw 'inner'; yield 1; }
  check('nor do they replace its own', attempt(() => [ ...inside() ]) + ' ' + logged(), 'thrown inner angry');
}

// a yield while it is left: it goes on later and only then returns
{
  function* stays() {
    try {
      yield 1;
    } finally {
      const got = yield 'stay';
      log.push('got ' + got);
      yield 'still';
      log.push('leaves');
    }
    log.push('never');
  }
  const g = stays();
  for (const x of g) break;
  check('not left yet', JSON.stringify(g.next('it')) + ' ' + logged(), '{"value":"still","done":false} got it');
  check('left now', JSON.stringify(g.next()) + ' ' + logged(), '{"done":true} leaves');
  check('and done', JSON.stringify(g.next()), '{"done":true}');

  const h = stays();
  h.next();
  check('return yields', JSON.stringify(h.return('r')), '{"value":"stay","done":false}');
  check('rest of it', [ ...h ].join() + ' ' + logged(), 'still got undefined leaves');

  const i = stays();
  i.next();
  i.return('r');
  i.next();
  check('its value comes last', JSON.stringify(i.next()) + ' ' + logged(), '{"value":"r","done":true} got undefined leaves');

  function* around() { try { yield* stays(); } finally { log.push('around'); } }
  const j = around();
  for (const x of j) break;
  check('one level further', [ ...j ].join() + ' ' + logged(), 'still got undefined leaves around');

  const k = stays();
  k.next();
  k.return();
  check('an error while it is left', attempt(() => k.throw('late')) + ' ' + JSON.stringify(k.next()), 'thrown late {"done":true}');

  function* replaces() { try { yield 1; } finally { throw 'instead'; } }
  check('an error instead', attempt(() => { for (const x of replaces()) break; }), 'thrown instead');
  function* keeps() { while (true) { try { yield 1; } finally { log.push('again'); continue; } } }
  const l = keeps();
  l.next();
  check('does not want to end', JSON.stringify([ l.return(5), l.next() ]) + ' ' + logged(), '[{"value":1,"done":false},{"value":1,"done":false}] again again');
  check('an error does not end it either', JSON.stringify(l.throw('x')) + ' ' + logged(), '{"value":1,"done":false} again');
}

// it can't step while it runs
{
  let self;
  const errors = [];
  function* steps() {
    for (const way of [ () => self.next(), () => { for (const x of self) return x; }, () => [ ...self ], () => { const [ x ] = self; return x; }, () => Array.from(self), () => self.return(1), () => self.throw(1) ]) {
      errors.push(attempt(way));
      yield errors.length;
    }
  }
  self = steps();
  check('goes on after it tried', [ ...self ].join(), '1,2,3,4,5,6,7');
  check('running already', errors.join(), Array(7).fill('TypeError').join());

  function* delegates() { yield 0; yield* self; }
  self = delegates();
  self.next();
  check('to itself', attempt(() => self.next()), 'TypeError');
  function* first() { yield* other; }
  function* second() { yield 1; for (const x of self) yield x; }
  const other = second();
  self = first();
  self.next();
  check('in a circle', attempt(() => self.next()), 'TypeError');
}

// what it is sent
{
  function* echoes() { let got = yield 'start'; while (got !== undefined) got = yield got; }
  function* passes() { yield* echoes(); }
  for (const make of [ echoes, passes ]) {
    const g = make();
    g.next('nobody gets it');
    const list = [ 1, 2 ];
    check('sent', [ g.next(5).value, g.next('text').value, g.next(-0.5).value, g.next(null).value ].join(), '5,text,-0.5,');
    check('the same object', g.next(list).value === list, true);
    check('the same wide text', g.next('ш' + list.length).value, 'ш2');
    check('nothing', g.next().done, true);
  }
  function* catches() { while (true) { try { yield 'wait'; } catch (e) { yield 'got ' + e; } } }
  const g = catches();
  g.next();
  check('thrown in', g.throw('it').value + g.next().value, 'got itwait');
  function* below() { yield* catches(); }
  const h = below();
  h.next();
  check('thrown in below', h.throw('it').value + h.next().value, 'got itwait');
}

// results of others are passed on as they are
{
  const results = [ { value: 1, done: false, more: 'x' }, { get value() { log.push('read'); return 2; }, done: 0 }, { done: false }, { value: 3, done: true } ];
  let i = 0;
  const own = { [Symbol.iterator]() { i = 0; return this; }, next() { return results[i++]; } };
  function* passes() { return yield* own; }
  function* twice() { return yield* passes(); }
  for (const make of [ passes, twice ]) {
    const g = make();
    check('the same results', [ g.next() === results[0], g.next() === results[1], g.next() === results[2], g.next().value ].join() + ' ' + logged(), 'true,true,true,3 ');
    check('their values', [ ...make() ].join() + ' ' + logged(), '1,2, read');
    let text = '';
    for (const x of make()) text += x + ';';
    check('their values in a loop', text + ' ' + logged(), '1;2;undefined; read');
  }
  results[1] = { get value() { throw 'no value'; }, done: false };
  check('a value that throws', attempt(() => [ ...passes() ]), 'thrown no value');
  check('a value that throws in a loop', attempt(() => { for (const x of twice()) log.push(x); }) + ' ' + logged(), 'thrown no value 1');
}

// a generator of a class, with this and arguments
{
  class Tree {
    constructor(value, left, right) { this.value = value; this.left = left; this.right = right; }
    *[Symbol.iterator]() {
      if (this.left) yield* this.left;
      yield this.value;
      if (this.right) for (const x of this.right) yield x;
    }
    *some() { for (const x of arguments) if (this.value !== x) yield x; }
    static *range(a, b = a + 3) { while (a < b) yield a++; }
  }
  const tree = new Tree(4, new Tree(2, new Tree(1), new Tree(3)), new Tree(6, new Tree(5)));
  check('tree', [ ...tree ].join(), '1,2,3,4,5,6');
  check('arguments', [ ...tree.some(3, 4, 5) ].join(), '3,5');
  check('defaults', [ ...Tree.range(2) ].join(), '2,3,4');
  check('an error in defaults', attempt(() => { function* f(a = undefined.x) { yield a; } return f(); }), 'TypeError');
}

// kept while other things are collected: old generators get young values, young ones old values
{
  function* keeps() {
    const held = [];
    let got = yield;
    while (got) {
      held.push(got);
      if (held.length > 20) held.shift();
      got = yield held[0].name + held.length;
    }
    return held;
  }
  const g = keeps();
  g.next();
  let last;
  for (let i = 0; i < 3000; i++) last = g.next({ name: 'n' + i, more: [ i ] }).value;
  check('sent objects', last, 'n298020');
  check('all there', g.next().value.map(x => x.name + x.more[0]).join(''), Array.from({ length: 20 }, (_, i) => 'n' + (2980 + i) + (2980 + i)).join(''));

  function* makes(n) { for (let i = 0; i < n; i++) yield { text: 't' + i, inner: count(3) }; }
  let sum = 0;
  for (const { text, inner } of makes(2000)) {
    for (const x of inner) sum += x;
    sum += text.length;
  }
  check('made objects', sum, 2000 * 3 + 2000 + 10 + 90 * 2 + 900 * 3 + 1000 * 4);
  const many = Array.from({ length: 300 }, (_, i) => count(i));
  let left = many.length, steps = 0;
  while (left > 0) {
    left = 0;
    for (const g of many) if (!g.next().done) left++;
    steps += left;
  }
  check('in turns', steps, 300 * 299 / 2);
}

// in functions that wait
const later = async () => {
  const seen = [];
  const reads = async g => {
    try {
      for (const x of g) seen.push(await x);
    } catch (e) {
      seen.push('caught ' + e);
    }
  };
  await Promise.all([ reads(fails(2)), reads(count(3)) ]);
  check('between waits', seen.join(), '0,0,1,caught e2,1,2');
  async function* mixed() {
    yield* count(2);
    for (const x of fails(1)) yield 'm' + x;
  }
  const all = [];
  try {
    for await (const x of mixed()) all.push(x);
  } catch (e) {
    all.push('caught ' + e);
  }
  check('under async ones', all.join(), '0,1,m0,caught e1');
  function* left() { try { yield 1; yield 2; } finally { log.push('left'); } }
  const breaks = async () => { for (const x of left()) { await null; return x; } };
  check('left while waiting', await breaks() + ' ' + logged(), '1 left');
};
later().then(() => console.log('ok'), e => {
  console.log(e.message ?? e);
  throw e;
});
