// big integers that fit 64 bits are plain ones: bi signed, bu unsigned. bu is also what only its lowest 64 bits are asked of:
// in BigInt.asUintN(64, (h ^ x) * p) or (h * 31n + x) & 0xffffffffffffffffn nothing needs the rest of the product
import { NoClone, litOf } from '../analyze/index.js';
import { O, NUM, NZ, buffers, constAV, constOf, endsOf, holdsBigs, mayFalse, onlyBig } from '../analyze/value.js';
import { wordOf } from '../bigint.js';
import { native } from './spots.js';
import { valueRep, isWord, CTYPE } from './layout.js';

const OPS = { __proto__: null, '+': 'add', '-': 'sub', '*': 'mul', '/': 'div', '%': 'mod', '**': 'pow', '&': 'and', '|': 'or', '^': 'xor', '<<': 'shl', '>>': 'shr' };
const fits = av => isWord(valueRep(av)), positive = av => (endsOf(av)[0] ?? -1n) >= 0n;
// has no block, see bigint.js
const small = av => endsOf(av).every(x => x !== null && wordOf(x) !== null);
const isCopy = i => i.op === 'toprim' || i.op === 'refine' || i.op === 'un' && !!i.steps;
// the bits of x that x % y is, null when it isn't as simple
const restOf = (x, y) => {
  const m = constOf(y)?.v;
  if (typeof m !== 'bigint' || m <= 0n) return null;
  return BigInt.asUintN(64, m) === 0n ? constAV((1n << 64n) - 1n) : positive(x) && (m & m - 1n) === 0n ? constAV(m - 1n) : null;
};
// whether the lowest bits of what u gives need only those of its operand i, without one: of all of them
const even = (b, u, i) => {
  if (u.op !== 'un' && u.op !== 'bin' || !onlyBig(b.av(u.a[0]))) return false;
  if (u.op === 'un') return u.x === '-' || u.x === '~';
  const y = b.av(u.a[1]);
  if (u.steps || onlyBig(y) && /^[-+*&|^]$/.test(u.x)) return true;
  if (u.x === '%') return restOf(b.av(u.a[0]), y) !== null;
  // too large ones throw
  const most = { __proto__: null, '<<': 1n << 29n, '**': 1n << 20n, '>>': 1n << 63n }[u.x];
  return !!most && onlyBig(y) && positive(y) && (endsOf(y)[1] ?? most) < most && (u.x !== '>>' || !i);
};

export default (B, E) => {
  // the lowest 64 bits of any
  E.lowOf = function (v, to) {
    if (typeof constOf(v.av)?.v === 'bigint') return this.literal(v.av, to);
    if (isWord(v.rep)) return v.rep === to ? v.code : `(${CTYPE[to]})${v.code}`;
    const w = this.conv(v, 'big'), as = to === 'bi' ? '(i64)' : '';
    if (w === '0ull') return as + w;
    if (w.startsWith('porf_big_load(')) return `${as}porf_big_low_of${w.slice(13)}`;
    return small(v.av) ? `(${CTYPE[to]})((i64)${w} >> 1)` : `${as}porf_big_low(${w})`;
  };
  E.widened = function (v) {
    if (typeof constOf(v.av)?.v === 'bigint') return this.literal(v.av, 'big');
    return small(v.av) ? `((u64)${v.code} << 1)` : `porf_big_${v.rep === 'bi' ? 's' : 'u'}64(${v.code})`;
  };

  // whether c asks for no more than the lowest 64 bits of what it's given as n
  E.cutArg = function (c, n) {
    const { fn, ssa } = c;
    if (c.generic || c.all || c.steps || fn.async || fn.generator || fn.usesArguments || n >= (fn.rest ?? Infinity)) return false;
    c.cut ??= [];
    if (c.cut[n] === undefined) {
      c.cut[n] = false; // for itself
      const b = new B.constructor(this, c, c, null);
      c.cut[n] = ssa.instrs.every(i => i.op !== 'param' || i.x !== n || !c.reach[i.b.id] || b.isCut(i));
    }
    return c.cut[n];
  };
  // and all that u calls of i
  B.givesCut = function (u, i) {
    const { a } = this, from = u.op === 'call' ? 2 : 1, o = this.av(u.a[0]), given = u.a.slice(from).map(x => this.av(x));
    if (u.a.indexOf(i) < from) return false;
    const to = from === 2 ? [ [ this.av(u.a[1]), o ] ] : a.methods(this.c, o, u.x.key);
    return !(o.f & O) && to.every(([ self, f ]) => !a.callsAny(f) && f.o.every(x => {
      if (x.kind !== 'func' || x.fn.cls && /^(constructor|derived)$/.test(x.fn.kind)) return false;
      try {
        const t = a.cloneFor(x, a.calledOn(u, x, self), given.length, u.a.slice(from).map(litOf), false, given);
        return u.a.every((x, n) => x !== i || this.em.cutArg(t, n - from));
      } catch (e) {
        if (e instanceof NoClone) return false;
        throw e;
      }
    }));
  };
  // what's too large for 64 bits, but nobody will know
  B.isLow = function (i) {
    if (!this.used) return false;
    while (isCopy(i)) [ i ] = i.a;
    if (i.op === 'param') return !!this.c.sig?.params.some(p => p.kind === 'arg' && p.n === i.x && p.rep === 'bu') && this.fullRep(i) === 'big';
    if (!this.words) {
      const { instrs } = this.c.ssa;
      this.words = new Set();
      // what uses a value comes after it
      for (let n = instrs.length; n--;) if (this.used.has(instrs[n]) && (even(this, instrs[n], null) || /^get(elem|prop|var)$/.test(instrs[n].op)) && this.fullRep(instrs[n]) === 'big' && !this.isConst(instrs[n]) && this.isCut(instrs[n])) this.words.add(instrs[n]);
    }
    return this.words.has(i);
  };
  // whether nothing asks for more of i than its lowest 64 bits
  B.isCut = function (i) {
    if (this.handed.has(i) && !this.slow.isCut(i)) return false;
    return i.uses.every(u => {
      if (!this.used.has(u)) return true;
      if (isCopy(u)) return u.a[0] === i && !this.v.checks?.has(u) && (fits(this.av(u)) || this.isCut(u));
      // with a text as its key it would be a property
      if (u.op === 'setelem') return u.a.indexOf(i) === 2 && !!buffers(this.av(u.a[0]))?.every(holdsBigs) && (k => !(k.f & ~(NUM | NZ)) && !k.o.length)(this.av(u.a[1]));
      if (u.op !== 'call' && u.op !== 'callm') return even(this, u, i) && (fits(this.av(u)) || this.isLow(u));
      const { key } = u.x ?? {};
      if (u.a.indexOf(i) === 2 && /^setBig(Ui|I)nt64$/.test(key) && native(this, u, this.av(u.a[0]), key, `DataView.prototype.${key}`)) return true;
      const bits = u.a.indexOf(i) === 2 && /^as(Ui|I)ntN$/.test(key) && constOf(this.av(u.a[1]))?.v;
      if (typeof bits !== 'number' || !native(this, u, this.av(u.a[0]), key, `BigInt.${key}`)) return this.givesCut(u, i);
      return bits >= 0 && bits < 65;
    });
  };

  B.bigUnary = function (i, v) {
    if (i.steps) return v;
    const av = this.av(i), rep = this.rep(i);
    if (isWord(rep)) return { av, rep, code: `(${CTYPE[rep]})(${i.x === '-' ? '0 - ' : '~'}${this.em.conv(v, 'bu')})` };
    return { av, rep: 'big', code: `porf_big_${i.x === '-' ? 'neg' : 'not'}(${this.em.conv(v, 'big')})` };
  };
  B.bigBinary = function (i, a, b) {
    let op = i.x;
    if (i.steps) {
      op = constOf(b.av).v > 0 ? '+' : '-';
      b = this.em.constV(1n);
    }
    if (op === '>>>') return this.genericBinary(i, a, b);
    const av = this.av(i), rep = this.rep(i);
    if (!(op in OPS)) return { av, rep: 'b', code: this.compare(op, a, b) };
    const code = isWord(rep) ? this.wordOp(op, a, b, rep) : this.wideOp(op, a, b);
    if (code !== null) return { av, rep: isWord(rep) ? rep : 'big', code };
    return { av, rep: 'big', code: `porf_big_${OPS[op]}(${this.em.conv(a, 'big')}, ${this.em.conv(b, 'big')})`, effect: /[/%]/.test(op) && mayFalse(b.av) };
  };
  // where the result has 64 bits. null: only by way of all of the operands
  B.wordOp = function (op, a, b, rep) {
    const { em } = this, as = `(${CTYPE[rep]})`, x = () => em.conv(a, 'bu'), [ from, to ] = endsOf(b.av), counts = fits(b.av) && from >= 0n;
    const once = code => /^\w+$/.test(code) ? code : this.temp('u64', code);
    switch (op) {
      case '+': case '-': case '*': case '&': case '|': case '^':
        if (rep === 'bi' && [ a, b ].every(v => valueRep(v.av) === 'bi')) return `(${em.conv(a, 'bi')} ${op} ${em.conv(b, 'bi')})`;
        return `${as}(${x()} ${op} ${em.conv(b, 'bu')})`;
      case '/': case '%': {
        const rest = op === '%' ? restOf(a.av, b.av) : null;
        if (rest) return `${as}(${x()} & ${em.literal(rest, 'bu')})`;
        const signed = !positive(a.av) || !positive(b.av), type = signed ? 'bi' : 'bu', all = fits(a.av);
        if (!all && op === '/' || !fits(b.av) || to === from && !from) return null;
        // the lowest one has no opposite
        if (signed && (valueRep(b.av) !== 'bi' || all && (valueRep(a.av) !== 'bi' || endsOf(a.av)[0] === -(2n ** 63n) && from <= -1n && to >= -1n))) return null;
        let y = em.conv(b, type);
        if (mayFalse(b.av)) {
          if (!/^\w+$/.test(y)) y = this.temp(CTYPE[type], y);
          this.line(`if (UNLIKELY(${y} == 0)) porf_big_fail(0);`);
        }
        return all ? `${as}(${em.conv(a, type)} ${op} ${y})` : `${as}porf_big_mod_${signed ? 's' : 'u'}64(${em.conv(a, 'big')}, ${y})`;
      }
      case '**': return counts ? `${as}porf_big_pow_low(${x()}, ${em.conv(b, 'bu')})` : null;
      case '<<': case '>>': {
        if (!counts) return null;
        const far = to > 63n, n = far ? once(em.conv(b, 'bu')) : em.conv(b, 'bu'), type = valueRep(a.av);
        if (op === '<<') return `${as}(${far ? `${n} > 63 ? 0 : ` : ''}${x()} << ${n})`;
        if (type === 'big') return `${as}porf_big_low_from(${em.conv(a, 'big')}, ${n})`;
        return `${as}(${far && type === 'bu' ? `${n} > 63 ? 0 : ` : ''}${em.conv(a, type)} >> ${far && type === 'bi' ? `(${n} > 63 ? 63 : ${n})` : n})`;
      }
    }
  };
  // more than 64 bits from two with less, null when they are that small that the inline part of any does it
  B.wideOp = function (op, a, b) {
    if (!/^[-+*]$/.test(op) || !fits(a.av) || !fits(b.av) || small(a.av) && small(b.av)) return null;
    const up = positive(a.av) && positive(b.av), type = up ? 'bu' : 'bi';
    if (!up && (op !== '*' || [ a, b ].some(v => valueRep(v.av) !== 'bi'))) return null;
    return `porf_big_${OPS[op]}_${up ? 'u' : 's'}64(${this.em.conv(a, type)}, ${this.em.conv(b, type)})`;
  };
  B.bigCompare = function (op, a, b) {
    const { em } = this, eq = /[=!]/.test(op[0]), is = eq ? `${op[0]}=` : op, x = valueRep(a.av), y = valueRep(b.av);
    if (isWord(x) && isWord(y)) {
      const type = x === 'bi' && y === 'bi' ? 'bi' : positive(a.av) && positive(b.av) ? 'bu' : null;
      if (type) return `(${em.conv(a, type)} ${is} ${em.conv(b, type)})`;
      return x === 'bi' ? `(porf_big_cmp_mixed(${em.conv(a, 'bi')}, ${em.conv(b, 'bu')}) ${is} 0)` : `(0 ${is} porf_big_cmp_mixed(${em.conv(b, 'bi')}, ${em.conv(a, 'bu')}))`;
    }
    const l = em.conv(a, 'big'), r = em.conv(b, 'big');
    if (!eq) return `(porf_big_cmp(${l}, ${r}) ${op} 0)`;
    return small(a.av) || small(b.av) ? `(${l} ${is} ${r})` : `${op[0] === '!' ? '!' : ''}porf_big_eq(${l}, ${r})`;
  };
};
