// checks in loops that always hold. Everything is a sum: an index is in bounds when `length - 1 - index`
// is never below zero, shown by adding others that never are. What's left to values from before the loop
// is tested once when it's entered. Sums that stay small with nothing left need no check in any loop
import { AV, I, NZ, O } from '../analyze/value.js';

const EXACT = 2 ** 53, HUGE = 2 ** 62, NEAR = 2 ** 10;
// what may be rounded shows nothing
const exact = (x, other = NaN) => Math.abs(x) < EXACT ? x : other;
// products of values, by name, and how often each is in there. '' is the constant
const plus = (a, b, n = 1) => {
  const r = new Map(a);
  for (const [ k, c ] of b) { const v = exact((r.get(k) ?? 0) + exact(c * n)); if (v === 0) r.delete(k); else r.set(k, v); }
  return r;
};
const only = c => new Map(c ? [ [ '', c ] ] : []);
const split = k => k ? k.split('*') : [];
const times = (a, b) => {
  let r = new Map();
  for (const [ k, c ] of a) for (const [ l, d ] of b) r = plus(r, [ [ [ ...split(k), ...split(l) ].sort().join('*'), exact(c * d) ] ]);
  return r;
};
const gcd = (a, b) => { while (b) [ a, b ] = [ b, a % b ]; return a; };
const isMask = i => i?.op === 'bin' && /^[&%]$/.test(i.x);

export default B => {
  B.findBounds = function () {
    this.safe = new Set(); // their checks are left out in the clean copy
    this.small = new Set(); // and in all
    this.tests = new Map(); // loop header to what has to hold there
    this.tested = new Map(); // and to the values in it
    this.keeps = []; // which need to be known later
    const { loops, views } = this, { edges, reach } = this.v, { blocks } = this.c.ssa;
    // calls that may change lengths
    const calls = i => this.shaky?.has(i) || i.op === 'toprim' && this.v.vals[i.id] && ((this.av(i.a[0]).f & O) !== 0 || this.av(i.a[0]).o.length > 0);
    const steady = new Map(), regions = new Set([ ...views.values() ].filter(r => {
      let top = r;
      while (top.around) top = top.around;
      if (!steady.has(top)) steady.set(top, top.twice && ![ ...top.set ].some(b => b.ins.some(calls)));
      return r.steady = steady.get(top);
    }));
    const checked = new Set(this.fast ? [ ...this.v.checks ].filter(i => i.op === 'bin' && /^[-+*]$/.test(i.x) && this.depths[i.b.id] && this.v.vals[i.id]) : []);
    if (!regions.size && !checked.size) return;
    this.dominates(blocks[0], blocks.at(-1)); // finds this.dom
    const names = new Map(), sums = new Map(), known = new Map(), changes = new Map();
    let tried, clean = false; // where lengths are those of views
    const whole = av => av instanceof AV && (av.f & ~NZ) === I && !av.o.length && av.lo >= -EXACT && av.hi <= EXACT;
    const int32 = av => whole(av) && av.lo >= -(2 ** 31) && av.hi < 2 ** 31;
    const constant = i => { const v = this.av(i); return whole(v) && v.lo === v.hi ? v.lo : null; };
    const inputs = (p, from) => p.a.filter((x, n) => edges[p.b.first + n] && from(p.b.preds[n]));
    const name = (id, x) => { if (!names.has(id)) names.set(id, { id, i: null, ...x }); return new Map([ [ id, 1 ] ]); };
    const range = s => {
      let lo = 0, hi = 0;
      for (const [ k, c ] of s) {
        let a = c, b = c;
        for (const id of split(k)) { const x = names.get(id), all = [ a * x.lo, a * x.hi, b * x.lo, b * x.hi ]; a = Math.min(...all); b = Math.max(...all); }
        lo = exact(lo + exact(a, -Infinity), -Infinity); hi = exact(hi + exact(b, Infinity), Infinity);
      }
      return [ lo, hi ];
    };
    // nothing in it gets out of an i64
    const small = s => [ ...s ].reduce((r, [ k, c ]) => r + split(k).reduce((m, id) => { const x = names.get(id); return m * Math.max(-x.lo, x.hi); }, Math.abs(c)), 0) < HUGE;
    // not only for no rounds at all
    const likely = s => [ ...s ].some(([ k, c ]) => k && c > 0) || [ ...s.values() ].reduce((r, c) => r + c, 0) >= 0;
    const every = (s, f) => [ ...s.keys() ].every(k => split(k).every(id => f(names.get(id))));
    const values = s => [ ...s.keys() ].flatMap(split).flatMap(id => { const x = names.get(id); return x.i ? [ x.i ] : (x.of ?? []).flatMap(values); });
    // whether it's made in loop h. Lengths are there before
    const inside = (x, h) => loops.get(h).has(x.b) && (x.i !== null || x.b !== h);
    const ready = (x, h) => x.start ? x.b === h : !inside(x, h);

    const bare = i => { while (/^(refine|tdz|toprim)$/.test(i.op)) i = i.a[0]; return i; };
    // the only value that gets to a phi
    const origin = p => {
      const seen = new Set(), work = [ p ];
      let one = null;
      for (let x; x = work.pop();) {
        if (seen.has(x = bare(x))) continue;
        seen.add(x);
        if (x.op === 'phi' && seen.size < 20 && (x.b === p.b || !this.dominates(x.b, p.b))) work.push(...inputs(x, () => true)); else if (one) return null; else one = x;
      }
      return one;
    };
    const sum = i => {
      let s = sums.get(i);
      if (s === undefined) { sums.set(i, null); s = made(i); if (s?.size > 8) s = null; sums.set(i, s ??= named(i)); }
      return s;
    };
    const named = i => {
      const av = this.av(i);
      return whole(av) && this.used.has(i) && !this.low(i) && /^i/.test(this.rep(i)) ? name('v' + i.id, { i, b: i.b, lo: av.lo, hi: av.hi }) : null;
    };
    const made = i => {
      const k = constant(i);
      if (k !== null) return only(k);
      if (!whole(this.av(i))) return null;
      if (i.op === 'phi') { const x = origin(i); return x && sum(x); }
      if (bare(i) !== i || i.op === 'un' && i.x === '+') return sum(i.a[0]);
      if (i.op === 'getprop' && i.x === 'length') { const v = clean && this.countedBy(i); return v && !v.bytes && !v.grows ? length(v, i.b) : null; }
      if (i.op !== 'bin') return null;
      const x = sum(i.a[0]), y = sum(i.a[1]), by = constant(i.a[1]);
      if (!x || !y) return null;
      const [ lo, hi ] = range(x);
      switch (i.x) {
        case '+': return plus(x, y);
        case '-': return plus(x, y, -1);
        case '*': return times(x, y);
        case '|': case '>>': return by === 0 && int32(this.av(i.a[0])) ? x : null;
        case '>>>': return by === 0 && lo >= 0 && hi < 2 ** 32 ? x : null;
        case '<<': return by >= 0 && by < 31 && lo * 2 ** by >= -(2 ** 31) && hi * 2 ** by < 2 ** 31 ? times(x, only(2 ** by)) : null;
      }
      return null;
    };
    const length = (v, b, w = false) => {
      let r = views.get(b);
      while (!r.own.has(v.base)) r = r.around;
      return name(w ? v.w : v.n, { b: r.header, lo: v.hope || this.av(v.base).f ? 0 : this.av(v.base).least, hi: 2 ** 32, grows: v.grows });
    };
    // what holds before the loop does so later too, when lengths get larger
    const stays = s => [ ...s ].every(([ k, c ]) => { const all = split(k).map(id => names.get(id)); return !all.some(x => x.grows) || c > 0 && all.every(x => x.lo >= 0); });

    // from each side of branches
    const facts = b => {
      let list = known.get(b);
      if (list) return list;
      known.set(b, list = []);
      for (let to = b, n = 0; to.id && n < 64 && list.length < 32; to = blocks[this.dom[to.id]], n++) {
        const from = to.preds.filter((p, n) => reach[p.id] && edges[to.first + n]), br = from.length === 1 ? from[0].last() : null;
        if (br?.op === 'br' && from[0].succs[0] !== from[0].succs[1]) compared(br.a[0], from[0].succs[0] === to, from[0], to, list);
      }
      return list;
    };
    const compared = (c, yes, at, to, list) => {
      while (c.op === 'un' && c.x === '!') { c = c.a[0]; yes = !yes; }
      const less = (a, b, n) => list.push({ s: plus(plus(b, a, -1), only(-n)) });
      if (c.op === 'rt') { // whether a loop is done
        const v = this.countedOver(c) && this.viewOf(c), n = v && !v.shrinks && sum(c.a[1]);
        if (n && !yes) less(n, length(v, c.b), 1); else if (n && !v.grows) less(length(v, c.b), n, 0);
        return;
      }
      const two = c.op === 'bin' && /^([<>]=?|[!=]==?)$/.test(c.x), a = sum(two ? c.a[0] : c), b = two ? sum(c.a[1]) : only(0);
      if (!a || !b) return;
      if (two && /[<>]/.test(c.x)) {
        const [ x, y ] = c.x[0] === '<' ? [ a, b ] : [ b, a ], same = c.x.length > 1;
        if (yes) less(x, y, same ? 0 : 1); else less(y, x, same ? 1 : 0);
        return;
      }
      if (two && c.x[0] === '=' ? yes : !yes) { less(a, b, 0); less(b, a, 0); return; }
      // counting by one never gets past what ends the loop
      const d = plus(a, b, -1);
      for (const [ k, c ] of d) {
        const p = names.get(k)?.i, set = p?.op === 'phi' && loops.get(p.b), by = set && adds(p), n = by?.size === 1 ? c * by.get('') : 0;
        if (Math.abs(n) !== 1 || !set.has(at) || !set.has(to) || at.succs.every(x => set.has(x)) || !p.b.preds.every(x => !set.has(x) || !reach[x.id] || this.dominates(at, x))) continue;
        const first = start(p), rest = plus(d, [ [ k, c ] ], -1);
        if (first && every(rest, x => !inside(x, p.b))) list.push({ s: plus(only(-1), d, -n), given: [ plus([], plus(rest, times(first, only(c))), -n) ] });
      }
    };

    // counters
    const start = p => {
      const list = inputs(p, x => !loops.get(p.b).has(x)), s = list.length === 1 ? sum(list[0]) : null, all = list.map(x => this.av(x));
      if (s && every(s, x => !inside(x, p.b))) return s;
      return all.every(whole) && named(p) ? name('s' + p.id, { b: p.b, start: true, code: 'v' + p.id, lo: Math.min(...all.map(x => x.lo)), hi: Math.max(...all.map(x => x.hi)) }) : null;
    };
    // a counter stays itself where it's known to be one number
    const same = i => sum(bare(i)) ?? sum(i);
    // what one round adds
    const change = p => {
      let r = changes.get(p);
      if (r) return r;
      changes.set(p, r = [ -Infinity, Infinity ]);
      const set = loops.get(p.b), seen = new Map();
      const away = s => {
        const own = s?.get('v' + p.id) === 1;
        for (const [ k, c ] of s ?? []) {
          const x = names.get(k)?.i;
          if (own ? x !== p : c !== 1 || x?.op !== 'phi' || !set.has(x.b)) continue;
          const [ lo, hi ] = range(plus(s, [ [ k, 1 ] ], -1));
          if (own) return [ lo, hi ];
          let r = seen.get(x);
          if (!r) {
            seen.set(x, r = [ Infinity, -Infinity ]);
            const inner = loops.get(x.b);
            for (const y of inputs(x, b => !inner?.has(b))) { const [ lo, hi ] = away(same(y)); r[0] = Math.min(r[0], lo); r[1] = Math.max(r[1], hi); }
            if (inner) { const [ lo, hi ] = change(x), n = rounds(x.b); if (n && lo < 0) r[0] += lo * n; if (n && hi > 0) r[1] += hi * n; }
          }
          return [ r[0] + lo, r[1] + hi ];
        }
        return [ -Infinity, Infinity ];
      };
      const all = inputs(p, x => set.has(x)).map(x => away(same(x)));
      changes.set(p, r = [ exact(Math.min(...all.map(x => x[0])), -Infinity), exact(Math.max(...all.map(x => x[1])), Infinity) ]);
      return r;
    };
    // of loop h at most, by its counters
    const rounds = h => Math.min(...h.phis.filter(p => this.used.has(p) && named(p)).map(p => { const [ lo, hi ] = change(p), step = lo > 0 ? lo : -hi, av = this.av(p); return step > 0 ? Math.floor((av.hi - av.lo) / step) : Infinity; }));
    // the same as a sum, when it's always one from before the loop
    const adds = p => {
      const [ lo, hi ] = change(p);
      if (lo === hi) return only(lo);
      const all = inputs(p, x => loops.get(p.b).has(x)).map(x => { const s = same(x); return s && plus(s, [ [ 'v' + p.id, 1 ] ], -1); });
      return all.length && all.every(s => s && !plus(s, all[0], -1).size && every(s, x => !inside(x, p.b))) ? all[0] : null;
    };

    // whether its range is more than a guess
    const tight = i => {
      if (!i || constant(i) !== null || isMask(i) || i.op === 'getelem' || i.op === 'callm' || i.op === 'rt') return true;
      if (bare(i) !== i || i.op === 'bin' && /^>>>?$/.test(i.x) && constant(i.a[1]) !== null) return tight(i.a[0]);
      return i.op === 'bin' ? /^[|^]$/.test(i.x) && i.a.every(tight) : i.op === 'phi' && !loops.has(i.b) && inputs(i, () => true).every(tight);
    };
    // for one value: far when hardly any array fits
    const factsOf = x => {
      if (x.facts) return x.facts;
      const list = x.facts = [], me = new Map([ [ x.id, 1 ] ]), { i } = x, first = i?.op === 'phi' && loops.has(i.b) && start(i);
      if (first) {
        const [ lo, hi ] = change(i), own = adds(i), mine = plus(me, first, -1);
        if (lo >= 0) list.push({ s: mine });
        if (hi <= 0) list.push({ s: plus([], mine, -1) });
        // as many rounds as others count
        for (const q of i.b.phis) {
          const by = q !== i && this.used.has(q) && named(q) ? adds(q) : null, from = by?.size && start(q);
          if (!from) continue;
          const rounds = plus(named(q), from, -1), n = by.size === 1 ? by.get('') : 0;
          if (own) {
            const [ k, c ] = [ ...by ][0], d = own.get(k) / c, same = n ? plus(times(rounds, own), times(mine, by), -1) : Number.isInteger(d) && !plus(own, by, -d).size ? plus(times(rounds, only(d)), mine, -1) : null;
            if (same) list.push({ s: same }, { s: plus([], same, -1) });
          } else if (n) {
            const r = times(rounds, only(Math.sign(n))), m = times(mine, only(Math.abs(n)));
            if (hi < Infinity) list.push({ s: plus(times(r, only(hi)), m, -1), far: true });
            if (lo > -Infinity) list.push({ s: plus(m, times(r, only(lo)), -1), far: true });
          }
        }
      }
      // it can only have become longer since it was asked
      const grown = i?.op === 'getprop' && clean && this.viewOf(i);
      if (grown?.grows && !grown.shrinks) list.push({ s: plus(length(grown, i.b), me, -1) });
      // a mask or remainder is never above what it's made with, best what stays the same in the loop
      if (isMask(i) && constant(i.a[1]) === null && (i.x === '%' || constant(i.a[0]) === null)) {
        const h = views.get(i.b)?.header, moves = s => h && every(s, x => !inside(x, h)) ? 0 : 1;
        for (const by of (i.x === '%' ? [ i.a[1] ] : i.a).map(sum).filter(s => s).sort((x, y) => moves(x) - moves(y))) {
          const most = i.x === '%' ? plus(by, only(-1)) : by;
          list.push({ s: plus(most, me, -1), given: i.x === '%' ? [ most ] : [ most, plus(only(2 ** 31 - 1), most, -1) ] });
        }
      }
      const near = tight(i);
      list.push({ s: plus(me, only(x.lo), -1), far: x.lo < 0 || x.lo > 0 && !near }, { s: plus(only(x.hi), me, -1), far: !near || x.hi > NEAR && !isMask(i) });
      return list;
    };

    const terms = s => [ ...s ].filter(([ k ]) => k).sort(([ a ], [ b ]) => a < b ? -1 : 1).join(' ');
    // what has to hold before the loop, null when that's not enough
    const prove = (s, h, b, far, depth = 0) => {
      const [ lo, hi ] = range(s);
      if (lo >= 0) return [];
      if (hi < 0 || depth > 6 || s.size > 10) return null;
      const key = `${terms(s)} ${s.get('') ?? 0}`;
      if (!tried.has(key) && tried.size < 60) { tried.set(key, null); tried.set(key, proof(s, h, b, far, depth)); }
      return tried.get(key) ?? null;
    };
    const proof = (s, h, b, far, depth) => {
      let key = null, x = null;
      for (const k of s.keys()) for (const id of split(k)) { const y = names.get(id); if (inside(y, h) && (!x || (y.i?.id ?? 0) > (x.i?.id ?? 0))) { key = k; x = y; } }
      if (!x) return every(s, x => ready(x, h)) && stays(s) && small(s) && likely(s) ? [ s ] : null;
      let best = null;
      const c = s.get(key);
      for (const f of [ ...facts(b), ...factsOf(x) ]) for (const [ k, q ] of f.far && far ? [] : f.s) {
        if (!k || q > 0 !== c > 0) continue;
        const rest = split(key), part = split(k);
        if (!part.includes(x.id) || !part.every(id => { const n = rest.indexOf(id); return n >= 0 && rest.splice(n, 1); }) || rest.some(id => names.get(id).lo < 0)) continue;
        const m = gcd(Math.abs(q), Math.abs(c)), of = k === x.id && Math.abs(q) === 1 && last(x, f.s, h) || f.s;
        let r = prove(plus(times(s, only(Math.abs(q) / m)), times(of, new Map([ [ rest.join('*'), Math.abs(c) / m ] ])), -1), h, b, far, depth + 1);
        for (const x of f.given ?? []) { const g = r && prove(x, h, b, far, depth + 1); r = g && [ ...r, ...g ]; }
        if (r && !r.length) return r;
        best ??= r;
      }
      return best;
    };
    // a counter is at most `f + x` here, and gets there from its first one in steps
    const last = (x, f, h) => {
      const by = x.i?.op === 'phi' && loops.has(x.b) && adds(x.i), first = by && start(x.i), up = f.get(x.id) < 0;
      if (!first) return null;
      const size = up ? by : plus([], by, -1), hi = range(size)[1], end = plus(f, [ [ x.id, f.get(x.id) ] ], -1), way = up ? plus(end, first, -1) : plus(first, end);
      if (hi < 2 || ![ way, size ].every(s => every(s, x => ready(x, h) && !x.grows) && small(s))) return null;
      const id = `r${x.id}_${h.id}_${[ ...way ].join('_').replace(/[^\w]/g, '_')}`, code = this.sumCode(size, names);
      return plus(f, name(id, { b: h, start: true, code: `((${this.sumCode(way, names)}) % (${code} > 0 ? ${code} : 1))`, lo: 0, hi: hi - 1, of: [ way, size ] }), -1);
    };

    // whether every round gets there
    const often = (b, h) => {
      for (const [ l, set ] of [ ...loops ].filter(([ l, set ]) => set.has(b) && loops.get(h).has(l)).sort((x, y) => x[1].size - y[1].size)) {
        if (!l.preds.every(p => !set.has(p) || !reach[p.id] || this.dominates(b, p))) return false;
        b = l;
      }
      return true;
    };
    const simple = s => ((s.get('') ?? 0) >= 0 || s.size === 2) && [ ...s ].every(([ k, c ]) => !k || Math.abs(c) === 1);
    const holds = (goals, b, far) => {
      const all = [], nest = [ ...loops ].filter(([ h, set ]) => set.has(b) && views.get(h)?.steady).sort((x, y) => y[1].size - x[1].size);
      for (const g of goals) {
        let best = null, at;
        for (const [ h ] of nest) {
          tried = new Map();
          const r = prove(g, h, b, far);
          if (r && (!best || !r.length)) { best = r; at = h; }
          if (best && !best.length) break;
        }
        if (!best) return false;
        for (const s of best) all.push([ at, s ]);
      }
      const old = (h, s) => this.tests.get(h)?.get(terms(s)), stronger = (h, s) => old(h, s) && (old(h, s).get('') ?? 0) <= (s.get('') ?? 0);
      // what may not be reached only adds simple tests, all others would run in the slower copy for it
      if (!all.every(([ h, s ]) => stronger(h, s) || often(b, h) || simple(s))) return false;
      for (const [ h, s ] of all) if (!stronger(h, s)) { if (!this.tests.has(h)) this.tests.set(h, new Map()); this.tests.get(h).set(terms(s), s); }
      return true;
    };
    // of a sum that stays an integer
    const limits = i => {
      const x = sum(i.a[0]), y = sum(i.a[1]), s = x && y && (i.x === '*' ? times(x, y) : plus(x, y, i.x === '+' ? 1 : -1));
      return s && [ plus(only(2 ** 52), s, -1), plus(s, only(2 ** 52)) ];
    };
    for (const i of checked) if (limits(i)?.every(g => [ ...loops ].some(([ h, set ]) => set.has(i.b) && (tried = new Map(), prove(g, h, i.b, false)?.length === 0)))) this.small.add(i);
    if (!regions.size) return;
    clean = true;
    for (const x of [ names, sums, known, changes ]) x.clear();
    const work = [];
    for (const [ b, r ] of views) if (r.steady) for (const i of b.ins) {
      if (!this.v.vals[i.id]) continue;
      if (i.op === 'getprop' && i.x === 'length' && this.used.has(i) && !this.known(i)) { const v = this.countedBy(i); if (v && !v.bytes && (v.kind || this.av(i.a[0]).f)) v.some = true; }
      if (this.countedOver(i)) { const v = this.viewOf(i); if (v?.kind) v.some = true; }
      if (i.op === 'getelem' || i.op === 'setelem' || i.op === 'callm' && this.bytesOf(i)) {
        const v = this.viewOf(i), at = v && sum(i.a[1]);
        if (!at || v.shrinks || i.op === 'getelem' && !this.used.has(i) || this.inRange(i)) continue;
        const n = length(v, b, v.bytes && i.x.key[0] === 's'), size = v.bytes ? parseInt(i.x.key.match(/\d+/)[0]) / 8 : 1;
        work.push([ i, [ plus(plus(n, at, -1), only(-size)), at ], b, true ]);
      } else if (checked.has(i) && !this.small.has(i)) { const goals = limits(i); if (goals) work.push([ i, goals, b, false ]); }
    }
    // the second time with all tests of the first
    for (const [ i, ...x ] of [ ...work, ...work ]) if (!this.safe.has(i) && holds(...x)) this.safe.add(i);
    for (const [ h, list ] of this.tests) {
      const all = [ ...list.values() ];
      for (const s of list.values()) if (all.some(x => x !== s && range(plus(s, x, -1))[0] >= 0)) all.splice(all.indexOf(s), 1);
      this.tests.set(h, all.map(s => `${this.sumCode(s, names)} >= 0`));
      this.tested.set(h, all.flatMap(values));
    }
    for (const r of regions) {
      const list = [ ...r.own.values() ].flatMap(x => [ ...x.m ? [ `${x.m} == ${x.n}` ] : [], ...x.some ? [ `${x.n} > 0` ] : [] ]);
      if (list.length) this.tests.set(r.header, [ ...list, ...this.tests.get(r.header) ?? [] ]);
    }
    // inner loops can be entered again from the second copy
    this.keeps = [ ...this.tests.keys() ].filter(h => [ ...regions ].some(r => r.around && r.header !== h && loops.get(h).has(r.header)));
  };
  // loop h is entered: what to do first, and what has to hold for the clean copy
  B.testOf = function (h, clean) {
    const own = this.tests.get(h)?.join(' && ') ?? '', keep = this.keeps.includes(h);
    if (!clean) return [ keep ? `k${h.id} = ${own}; ` : '', '' ];
    const around = this.clean ? [] : this.keeps.filter(x => x !== h && this.loops.get(x).has(h)).map(x => 'k' + x.id);
    return [ keep ? `k${h.id} = ${own}; ` : '', [ ...around, ...own ? [ keep ? 'k' + h.id : own ] : [] ].join(' && ') ];
  };
  // after views changed
  B.forget = function (b) { return this.keeps.filter(h => this.loops.get(h).has(b)).map(h => ` k${h.id} = 0;`).join(''); };
  B.sumCode = function (s, names) {
    return [ ...s ].map(([ k, c ]) => k ? split(k).reduce((r, id) => `${r}${r && ' * '}(i64)${names.get(id).code ?? id}`, c === 1 ? '' : `${c}ll`) : `${c}ll`).join(' + ') || '0';
  };
};
