import { AV, ARGS, BOT, U, S, NUM, NZ, O, SYM, TDZ, NIL, ANY, UNDEF, OBJECT, STRING, BOOLEAN, NULL, LENGTH, ELEMENTS, join, constOf, isBot, isTyped, isWalked, withFlags, objOf, symbolName } from '../analyze/value.js';
import { goesOver } from '../analyze/index.js';
import { argRep, valueRep, isWord, fromList, EACH, CTYPE } from './layout.js';
import { declared, doubles, isInt, single } from '../library/annotations.js';
import { known, repOf } from './intrinsics.js';
import { TYPES } from '../types.js';
import { C, piece, num32, callValue, written } from './c.js';
import { tries } from '../analyze/build.js';
import { KIND, ARRAY_B, FUNC_B, packer } from './index.js';
import { told } from './told.js';

// made here and not by syntax/walk.js: nodes of one place share a layout, and a program's have none
export const ident = name => ({ type: 'Identifier', name });
export const literal = value => ({ type: 'Literal', value });
const pathOf = n => n.type === 'Identifier' ? ident(String(n.name)) : { type: 'MemberExpression', object: pathOf(n.object), property: ident(String(n.property.name)), computed: false, optional: false };
export const memberAt = (object, property) => ({ type: 'MemberExpression', object, property, computed: true, optional: false });
const callOf = (callee, args) => ({ type: 'CallExpression', callee, arguments: args, optional: false });
const any = (code, av = ANY) => ({ av, rep: 'box', code });
const strict = new AV(S | SYM);

// only looks at what it is given, and may throw
const LOOKS = new Set([ 'coercible', 'isobject', 'own' ]);
export const onlyLooks = i => i.op === 'rt' && LOOKS.has(i.x.name);
export const isIter = i => i.op === 'rt' && /^(getiter$|iter)/.test(i.x.name);
// patterns and defaults can throw before the first next
export const bindsFirst = fn => fn.generator && fn.node.params.some(p => p.type !== 'Identifier' && !(p.type === 'RestElement' && p.argument.type === 'Identifier'));

// states of generators kept inside each other, more could need too much of the stack
const MOST = 64;

// the next entry of a map or set that wasn't deleted, -1 after the last
const ENTRY = `static inline i32 entry_from(u32 table, u32 at) {
  const jsbits* const keys = (const jsbits*)(MEM + PORF_TABLE(table)->key);
  const u32 n = (u32)PORF_ARR_LEN(PORF_TABLE(table)->keys);
  while (at < n && keys[at] == ~0ull) at++;
  return at < n ? (i32)at : -1;
}`;

export default B => {
  B.variableOf = function (ctype, name) {
    (this.moreVars ??= new Map()).set(name, ctype);
    return name;
  };

  B.parent = function (c, code) {
    if (c.up) { const g = this.layout.group(c.up); return { text: 'u' + g.id, v: { av: c.protoSlot?.av ?? objOf(c.proto), rep: this.layout.repOf(g), code: `M(G${g.id}, ${code}, ${g.off})` } }; }
    return this.constSource(c.protoSlot ? c.protoSlot.av : c.proto ? objOf(c.proto, c.proto.single) : NULL);
  };
  B.makeClass = function (i) {
    const f = this.val(i.a[0]), sup = i.a.length > 1 ? this.val(i.a[1]) : null;
    this.split(f, o => {
      if (sup) this.dispatch(o.av.o, o.code, c => ({ text: String(c.id), v: c }), c => {
        if (c.up) this.store(c.up, o.code, this.layout.group(c.up).off, sup);
        const { up } = this.a.protoOf(c);
        if (!up) return;
        const own = this.temp('u32', this.source(c, 'prototype', o.code).v.code), [ from, ...others ] = sup.av.o;
        this.store(up, own, this.layout.group(up).off, isTyped(from) && !others.length ? this.source(from, 'prototype', sup.code).v : this.gen(memberAt(this.operand(sup), literal('prototype'))));
      });
    }, f => {
      const proto = this.gen(memberAt(this.operand(f), literal('prototype')));
      if (sup) {
        const s = any(this.temp('u64', this.em.conv(sup, 'box')), sup.av);
        this.line(`if (${s.code} == NULL_B) {`);
        this.builtinVoid('__Porffor_object_setPrototype', [ proto, this.em.constV(null) ]);
        this.line('} else {');
        const ok = this.builtin('__ecma262_IsConstructor', [ s ], BOOLEAN);
        this.line(`if (!${this.em.conv(ok, 'b')}) ${this.throwText('TypeError', 'Class extends value is not a constructor or null')}`);
        const p = this.gen(memberAt(this.operand(s), literal('prototype')));
        this.line(`if (!ISOBJECT(${p.code}) && ${p.code} != NULL_B) ${this.throwText('TypeError', 'Class extends value does not have a valid prototype')}`);
        this.builtinVoid('__Porffor_object_setPrototype', [ f, s ]);
        this.builtinVoid('__Porffor_object_setPrototype', [ proto, p ]);
        this.line('}');
      }
      this.builtinVoid('__Porffor_object_define', [ f, this.em.constV('prototype'), proto, num32(0) ]);
    });
    if (this.used.has(i) && !this.known(i)) this.assign(i, f);
  };

  B.superCall = function (i) {
    const parent = this.val(i.a[0]), target = this.val(i.a[1]), own = this.param('this', this.c.thisv), self = { ...own, av: withFlags(own.av, O) }, done = r => this.assign(i, r);
    const call = (args, list) => {
      const known = (x, f) => {
        if (!x.fn?.constructs) return this.line(this.throwText('TypeError', 'Super constructor is not a constructor'));
        this.callTarget(i, x, f, self, args, r => this.constructed(r, self, done), { isSuper: true, newt: target, list });
      };
      this.split(parent, f => this.dispatch(f.av.o, f.code, c => ({ text: String(c.id), v: c }), c => known(c, { ...f, av: objOf(c, c.single) })), f => {
        const own = f.av.o.filter(x => x.kind === 'func'), sure = own.length === 1 && !this.a.callsAny(f.av, 1);
        if (sure && !f.av.f && f.av.o.length === 1) return known(own[0], f);
        const b = any(this.temp('u64', this.em.conv(f, 'box')), f.av);
        // as in callValue
        if (sure) {
          this.line(`if (UNLIKELY(!ISTAG(${b.code}, ${TYPES.function}))) ${this.throwText('TypeError', 'Super constructor is not a constructor')}`);
          return known(own[0], { ...b, av: objOf(own[0], own[0].single) });
        }
        const ok = this.builtin('__ecma262_IsConstructor', [ b ], BOOLEAN);
        this.line(`if (!${this.em.conv(ok, 'b')}) ${this.throwText('TypeError', 'Super constructor is not a constructor')}`);
        const given = args.map(x => this.arg(x)), all = list ? this.spreads(this.handOver(list)) : {};
        const s = any(this.temp('u64', this.em.conv(self, 'box')), self.av), nt = this.arg(target);
        const r = this.result(callValue(this.arg(b), this.arg(s), given, { target: nt, ...all }));
        const made = this.temp('u64', this.em.conv(r, 'box'));
        done({ av: OBJECT, rep: 'box', code: `(ISOBJECT(${made}) ? ${made} : ${s.code})` });
      });
    };
    if (i.op === 'super') call(this.args(i, 2)); else this.withList(i, this.listOf(i, 2), call);
  };

  const NONE = { typed: false, array: false, str: false, other: false, own: [], bare: [], record: false, bad: false };
  // kinds: 0 typed array, 1 array, 2 string, 3 anything else through its iterator, from 4 on those of own.
  // 'Table' is a map or set only the running loop can tell, 'Pair' an entry of one that is taken apart without being made,
  // 'List' an array whose keys() or entries() the loop goes over, see asks
  // what the language's own functions declare is that: they see what it has, not what it says it has
  const DECLARED = { [TYPES.array]: { array: true, own: [] }, [TYPES.set]: { array: false, own: [ 'Set' ] }, [TYPES.map]: { array: false, own: [ 'Map' ] } };
  B.kindsOf = function (av, how, loop = false, t = null, asks = null) {
    const is = t && !t.narrowed && DECLARED[single(t)];
    if (is) return { ...NONE, array: is.array, own: [ ...is.own ] };
    const typed = av.o.some(isTyped), all = (av.f & O) !== 0, rest = av.o.filter(x => !isTyped(x)), array = all || rest.some(x => x.kind === 'array');
    const hosts = all ? [] : rest.filter(x => x.kind === 'host' && isWalked(x)), asked = new Set(hosts.filter(x => this.a.goneOver(x)).map(x => x.type));
    const table = all || asked.has('Map') || asked.has('Set') || rest.some(x => this.a.isOneOf(x, 'Map', 'Set')), own = [ ...new Set(hosts.map(x => x.type)) ].filter(x => !asked.has(x) && !(table && isTable(x)));
    if (table && loop) own.unshift('Table');
    if (asks && asks !== 'values') own.push('List');
    const gone = x => x.kind === 'array' && how === null && this.a.goneOver(x), others = rest.filter(x => x.kind === 'array' ? gone(x) : !own.includes(x.type)), other = all || others.some(x => gone(x) || this.a.iterates(x));
    // types of which one can have an iterator of its own
    const bare = how !== null || !this.link.definesKey('iterator') ? [] : [ array && 'Array', ...own.filter(x => x in ELEMENTS) ].filter(x => x && (all || rest.some(y => x === 'Array' && gone(y) || this.a.isOneOf(y, x))));
    return { typed, array, str: (av.f & (S | O)) !== 0, other, own, bare, bad: (av.f & ~(S | O)) !== 0 || others.length > 0, record: other || array && how === null && this.link.ownArrayIterator() };
  };
  const onlyText = ({ typed, array, str, own, record }) => str && !typed && !array && !own.length && !record;
  const tagged = (b, type) => `ISTAG(${b}, ${type})`;
  const sole = ({ typed, array, str, own, bad, record }) => !record && !bad && typed + array + str + own.length === 1;
  const tests = (em, b, { typed, array, str, own }) => [ typed && [ `ISTYPED(${b})`, 0 ], array && [ tagged(b, TYPES.array), 1 ], str && [ `ISSTR(${b})`, 2 ], ...own.map((x, n) => x !== 'Table' && x !== 'List' && [ tagged(b, em.hostType(x)), 4 + n ]) ].filter(Boolean);
  const isTable = type => type !== 'Pair' && type !== 'List' && !(type in ELEMENTS);
  const loops = g => g.uses.some(u => u.op === 'rt' && u.x.name === 'iterstep');
  const howOf = (it, type) => it.how ?? (it.asks && (type === 'Table' || type === 'List') ? it.asks : type === 'Map' || type === 'Table' ? 'entries' : 'values');
  const HOW = { null: 0, keys: 1, values: 2, entries: 3 };
  // how: as keys(), values() or entries() of it do
  B.iterOn = function (id, av, how, loop, t, asks = null) { const k = this.kindsOf(av, how, loop, t, asks); return { k, kind: `ik${id}`, of: `io${id}`, at: `ii${id}`, val: `iv${id}`, char: onlyText(k) && `ic${id}`, list: `iq${id}`, half: `iw${id}`, elem: `ie${id}`, how, asks, av }; };
  // what i goes over itself, without the objects whose iterators the program calls
  B.itself = function (i, v) { const av = this.a.overOf(this.v, i, v.av); return av === v.av ? v : { ...v, av }; };
  // what i iterates: the value, or what its own iterator makes
  B.over = function (i, v) { const to = this.a.opens(this.v, i, v.av); return to ? { av: to.av, rep: isBot(to.av) ? 'x' : 'box', code: `io${i.id}`, i, opened: to.all ? '1' : `ib${i.id}` } : v; };
  B.open = function (i, v) {
    const to = this.a.opens(this.v, i, v.av);
    if (!to) return v;
    const obj = { av: withFlags(v.av, 0, to.own), rep: 'ref' }, call = () => this.callMethod(i, obj, this.a.ITERATOR, [], r => this.line(`${this.variableOf('u64', `io${i.id}`)} = ${this.em.conv(r, 'box')};`));
    if (to.all) {
      if (v.av.f) this.line(`if (UNLIKELY(${v.rep === 'ref' ? `${v.code} < 2` : `!ISOBJECT(${v.code})`})) ${this.throwText('TypeError', 'value is not iterable')}`);
      obj.code = this.em.conv({ ...v, av: obj.av }, 'ref');
      call();
    } else {
      const of = this.variableOf('u64', `io${i.id}`), opened = this.variableOf('int', `ib${i.id}`);
      this.line(`${of} = ${this.em.conv(v, 'box')}; ${opened} = 0;`);
      obj.code = `(u32)${of}`;
      this.line(`if (ISTYPED(${of}) && (${this.among(`CID(${obj.code})`, to.own, v.av.o.filter(isTyped))})) {`);
      call();
      this.line(`${opened} = 1;`);
      this.line('}');
    }
    return this.over(i, v);
  };
  // the record for what goes over v. an iterator that was made already is only asked for next, not for an iterator
  B.iterRecord = function ({ opened }, b) {
    const direct = opened && `${this.em.iterDirect()}(${b})`;
    return opened === '1' ? direct : opened ? `${opened} ? ${direct} : ${this.em.iterOpen()}(${b})` : `${this.em.iterOpen()}(${b})`;
  };
  // asks: v is what the call gave then, and the ones it isn't made for were sorted out before
  B.iterStart = function (id, v, how = null, loop = false, asks = null) {
    const it = this.iterOn(id, v.av, how, loop, v.t, asks), { typed, array, str, own, bare, record } = it.k, b = it.of, some = own.map((x, n) => [ x, 4 + n ]), only = sole(it.k), table = own.includes('Table');
    if (v.av.f === ARGS) { this.line(`${this.variableOf('u32', it.at)} = 0;`); return it; }
    for (const [ t, n ] of [ [ 'int', it.kind ], [ 'u64', it.of ], [ 'u32', it.at ], it.char ? [ 'int', it.char ] : [ 'u64', it.val ] ]) this.variableOf(t, n);
    this.line(`${it.at} = 0; ${table && howOf(it, 'Table') === 'entries' ? `${this.variableOf('u64', it.half)} = 0; ` : ''}${it.of} = ${this.em.conv(v, 'box')};`);
    if (only) this.line(`${it.kind} = ${typed ? 0 : array ? 1 : str ? 2 : 4};`);
      else {
        const list = tests(this.em, b, how === null && this.link.ownArrayIterator() ? { ...it.k, array: false } : it.k);
        for (const x of list) if (bare.includes(x[1] === 1 ? 'Array' : own[x[1] - 4])) x[0] += ` && (!*(const u32*)(MEM + (u32)${b} + 12) || ${this.em.ownWalks()}(${b}))`;
        if (table && !asks) { this.em.walksTables(); list.push([ `porf_walk_start(${b}, ${HOW[how]}, &${this.variableOf('u32', it.list)}, &${it.at})`, 4 ]); }
        this.line(list.map(([ t, k ]) => `if (${t}) ${it.kind} = ${k}; else`).join(' ') + ' {');
        if (!record) this.line(this.throwText('TypeError', 'value is not iterable'));
          else {
            this.line(`${it.kind} = 3; ${it.of} = ${this.iterRecord(v, b)};`);
            this.link.include('__Porffor_iterator_close');
          }
        this.line('}');
      }
    for (const [ x, k ] of some) if (isTable(x) && !table) {
      this.variableOf('u32', it.list);
      this.line(`${only ? '' : `if (${it.kind} == ${k}) `}{ ${it.list} = *(u32*)(MEM + (u32)${b}); ${it.at} = *(u32*)(MEM + (u32)${b} + 20); }`);
    }
    return it;
  };
  // a loop over what x gives. the call is only made for what isn't a list, map or set that the language's own method goes over
  B.iterAsked = function (i, x) {
    const it = this.iterFor(i), { key } = x.x, how = HOW[key], v = this.receiver(x), b = this.temp('u64', this.em.conv(v, 'box')), kind = type => 4 + it.k.own.indexOf(type);
    for (const [ t, n ] of [ [ 'int', it.kind ], [ 'u64', it.of ], [ 'u32', it.at ], [ 'u32', it.list ], [ 'u64', it.val ] ]) this.variableOf(t, n);
    this.em.walksLists();
    this.line(`${it.at} = 0; ${key === 'entries' ? `${this.variableOf('u64', it.half)} = 0; ` : ''}${it.of} = ${b};`);
    this.line(`if (porf_walk_start(${b}, ${how}, &${it.list}, &${it.at})) ${it.kind} = ${kind('Table')}; else if (porf_list_start(${b}, ${how})) ${it.kind} = ${key === 'values' ? 1 : kind('List')}; else {`);
    const o = this.callable({ av: v.av, rep: 'box', code: b }, key), done = r => { if (!isBot(r.av)) this.line(`${it.of} = ${this.em.conv(r, 'box')};`); };
    if (!isBot(o.av)) this.split(o, o => this.callMethod(x, o, key, [], done), o => this.callRest(x, o, key, [], done, {}));
    this.iterStart(i.id, this.open(i, this.itself(i, { av: this.gives(x), rep: 'box', code: it.of })), null, true, key);
    this.line('}');
  };
  const recordDone = it => `iter_done(${it.of})`;
  // loop: nothing asks again after the last one
  B.iterStep = function (it, loop = true, bits = 'arr_bits') {
    const t = 'x' + this.temps++, { typed, array, str, own, record } = it.k, both = it.how === 'entries', p = `(u32)${it.of}`;
    // a loop counts itself
    const at = it.n ?? it.at, step = (over, first = '') => {
      const then = [ first, it.n ? '' : `${it.at}++;` ].filter(Boolean).join(' ');
      this.line(`${t} = ${at} >= ${over};${then && ` if (!${t}) ${first ? `{ ${then} }` : then}`}${loop ? '' : ` else ${it.at} = ~0u;`}`);
    };
    if (it.place) { this.line(`const int ${t} = ${it.place.finds ? this.findNext(it.place.finds) : it.place.step};`); return t; }
    if (it.av.f === ARGS) { this.line(`int ${t} = ${at} >= ${this.countOf(it)};${it.n ? '' : ` if (!${t}) ${it.at}++;`}`); return t; }
    this.line(`int ${t};`);
    const parts = [];
    if (typed) parts.push([ 0, () => {
      const e = both && this.elemOf(it, at);
      step(it.view?.n ?? `LEN(${p})`, e ? `${this.variableOf(CTYPE[e.rep], it.elem)} = ${e.code};` : '');
    } ]);
    if (array) parts.push([ 1, () => step(`SLEN(${it.of})`, it.how === 'keys' ? '' : `${it.val} = ${bits}(${p}, ${at}); if (UNLIKELY(${it.val} == JV_UNDEFINED_BITS)) ${it.val} = ${this.em.iterHole()}(${it.of}, ${at});`) ]);
    if (str) parts.push([ 2, () => this.line(`${t} = ${it.at} >= SLEN(${it.of}); if (!${t}) { ${it.char ? `${it.char} = ${this.withChars('chr_point')}(${it.of}, ${it.at}); ${it.at} += 1 + (${it.char} > 0xffff)` : `${it.val} = str_point_at(${it.of}, ${it.at}); ${it.at} += SLEN(${it.val})`}; }`) ]);
    own.forEach((type, n) => parts.push([ 4 + n, () => {
      const how = howOf(it, type);
      if (type === 'Table') return this.line(`${t} = porf_walk_step(${it.of}, ${HOW[it.asks ?? it.how]}, &${it.list}, &${it.at}, &${it.val}, ${how === 'entries' ? `&${it.half}` : 0});`);
      if (type === 'List') return step(`SLEN(${it.of})`, `${it.val} = ${at} ? BD((double)${at}) : JV_ZERO_BITS;${how === 'entries' ? ` ${it.half} = arr_bits(${p}, ${at}); if (UNLIKELY(${it.half} == JV_UNDEFINED_BITS)) ${it.half} = ${this.em.iterHole()}(${it.of}, ${at}); if (!${it.half}) ${it.half} = JV_ZERO_BITS;` : ''}`);
      if (type === 'Pair') return this.line(`${t} = ${it.at} > 1; if (!${t} && ${it.at}++) ${it.val} = ${it.half};`);
      if (type in ELEMENTS) {
        if (it.view) return step(it.view.n, how === 'entries' ? `${this.variableOf(CTYPE[ELEMENTS[type].rep], `${it.elem}_${n}`)} = ${this.elemIn(it, type, at).code};` : '');
        this.line(`{ i32 n = BUFLEN(${p}); if (UNLIKELY(n < 0 || PORF_VIEW_GONE(${p}))) n = ${this.em.viewLength()}(${it.of});`);
        step('(u32)n', how === 'entries' ? `${this.variableOf(CTYPE[ELEMENTS[type].rep], `${it.elem}_${n}`)} = ${this.elemIn(it, type, at).code};` : '');
        return this.line('}');
      }
      const key = `k[${it.at}]`, value = type === 'Map' ? `((const u64*)(MEM + PORF_ARR_ENT(*(u32*)(MEM + ${p} + 4))))[${it.at}]` : key;
      this.line(`{ const u32 l = *(u32*)(MEM + ${p}); if (UNLIKELY(l != ${this.variableOf('u32', it.list)})) { ${it.at} = ${this.em.tableForward()}(${p}, ${it.list}, ${it.at}); ${it.list} = l; }`);
      this.line(`const u32 n = (u32)PORF_ARR_LEN(l); const u64* k = (const u64*)(MEM + PORF_ARR_ENT(l)); while (${it.at} < n && ${key} == ~0ull) ${it.at}++;`);
      this.line(`${t} = ${it.at} >= n; if (!${t}) { ${it.val} = ${how === 'values' ? value : key}; ${how === 'entries' ? `${this.variableOf('u64', it.half)} = ${value}; ` : ''}${it.at}++; }${loop ? '' : ` else ${it.list} = 0;`} }`);
    } ]));
    if (record) parts.push([ 3, () => {
      this.line(`${t} = porf_iter_step(${p}, &${it.val}); if (${t} < 0) { ${it.val} = ${this.em.iterNext()}(${it.of}); ${t} = ${recordDone(it)}; }`);
      if (loop) this.line(`if (${t}) porf_iter_done(${p});`);
    } ]);
    this.cases(it, parts);
    return t;
  };
  // whether the last one was already
  B.iterOver = it => [ it.k.record && `${it.kind} == 3 && ${recordDone(it)}`, ...it.k.own.map((x, n) => x !== 'Pair' && `${it.kind} == ${4 + n} && ${x in ELEMENTS ? `${it.at} == ~0u` : `!${it.list}`}`) ].filter(Boolean).join(' || ');
  B.cases = function (it, parts) {
    parts.forEach(([ k, fn ], n) => {
      if (parts.length > 1) this.line(`${n ? '} else ' : ''}${n === parts.length - 1 ? '' : `if (${[ 'Table', 'Pair' ].includes(it.k.own[k - 4]) ? 'PORF_TABLES && ' : ''}${it.kind} == ${k}) `}{`);
      fn();
    });
    if (parts.length > 1) this.line('}');
  };
  B.elemOf = function (it, at, code = null) {
    const l = this.arrays(it.av), g = this.layout.group(l[0].elem), rep = this.layout.repOf(g);
    return fromList(l.reduce((r, x) => join(r, x.elem.av), BOT), rep, code ?? (it.view ? `((struct G${g.id}*)(${it.view.p} + (i64)${at} * ${EACH[rep]}))->v` : `M(G${g.id}, ELS((u32)${it.of}), 8 + ${at} * ${EACH[rep]})`));
  };
  B.elemIn = function (it, type, at) {
    const { c, size } = ELEMENTS[type];
    return this.loaded(type, it.view ? `((struct El_${c}*)(${it.view.p} + (i64)${at} * ${size}))->v` : `M(El_${c}, BUFELS((u32)${it.of}), ${at} * ${size})`);
  };
  // key and value of what one of the kinds gave
  B.halves = function (it, kind) {
    const index = { av: LENGTH, rep: 'i32', code: it.n ? `(i32)${it.n}` : `(i32)(${it.at} - 1)` }, type = it.k.own[kind - 4];
    if (kind === 0) return [ index, { ...this.elemOf(it, it.at), code: it.elem } ];
    if (kind === 1) return [ index, any(it.val) ];
    if (type in ELEMENTS) return [ index, { ...this.loaded(type, ''), code: `${it.elem}_${kind - 4}` } ];
    const from = it.av.o.filter(x => x.type === type), of = slot => it.av.f & O ? ANY : from.reduce((r, x) => join(r, x.leaked ? ANY : x[slot].av), BOT);
    return [ any(it.val, of('held')), any(howOf(it, type) === 'entries' ? it.half : it.val, of(type === 'Map' ? 'kept' : 'held')) ];
  };
  // ints: all are integers there, which is what's expected. apart: a pair isn't made, both halves are in the iterator
  B.iterValue = function (it, done, ints = null, apart = false) {
    if (it.place?.finds) return done(this.foundOne(it.place.finds));
    if (it.place) return isBot(it.place.value.av) ? this.line('__builtin_unreachable();') : done(it.place.value);
    const at = it.n ?? `(${it.at} - 1)`;
    if (it.av.f === ARGS) return this.anyArgAt(at, done);
    const parts = [], { typed, array, str, own, record } = it.k;
    const one = (kind, how) => {
      const l = this.halves(it, kind);
      if (l.some(x => isBot(x.av))) return this.line('__builtin_unreachable();');
      done(how === 'entries' ? any(this.boxArray(l)) : l[how === 'keys' ? 0 : 1]);
    };
    if (typed) parts.push([ 0, () => {
      if (it.how === 'keys' || it.how === 'entries') return one(0, it.how);
      const e = this.elemOf(it, at);
      if (isBot(e.av)) return this.line('__builtin_unreachable();');
      done(ints ? { av: ints, rep: 'i32', code: `(int)${e.code}` } : e);
    } ]);
    own.forEach((type, n) => type !== 'Table' && type !== 'Pair' && type !== 'List' && parts.push([ 4 + n, () => type in ELEMENTS && howOf(it, type) === 'values' ? done(this.elemIn(it, type, at)) : one(4 + n, howOf(it, type)) ]));
    const val = !apart && own.includes('Table') && howOf(it, 'Table') === 'entries' ? `(PORF_TABLES && ${it.half} ? porf_pair(${it.val}, ${it.half}) : ${it.val})` : it.val;
    if (array && (it.how === 'keys' || it.how === 'entries')) parts.push([ 1, () => one(1, it.how) ]);
      else if (array || str || record) parts.push([ 1, () => done(it.char ? any(this.withChars(`chr_text(${it.char})`), STRING) : any(val, record || array ? ANY : STRING)) ]);
    this.cases(it, parts);
  };
  B.iterClose = function (it) {
    if (it.k.record) this.line(`if (${it.kind} == 3) ${this.em.iterShut()}(${it.of});`);
  };
  B.iterFor = function (g) { return (this.iters ??= new Map()).get(g) ?? this.iters.set(g, this.iterInfo(g)).get(g); };
  B.iterOf = function (i) {
    const [ g, n ] = i.a, it = this.iterFor(g);
    if (!n || !this.counts(g)) return it;
    // typed arrays without elements may be detached
    const view = it.asks ? null : this.viewOf(i);
    return { ...it, n: `(u32)${this.val(n).code}`, view: view?.kind && !this.clean ? null : view };
  };
  // the general version has to do without the iterator too, it may have to go on
  B.walks = function (i) { return i.op === 'callm' && !(this.slow && (!this.slow.folded.has(i) || this.slow.waived.has(i))) && this.a.walks(this.v, i, this.av(i.a[0])); };
  // keys(), values() or entries() of something unknown, for one loop: only that tells whether it has to be called. as the general version does it
  B.asks = function (i) {
    if (this.slow) return this.slow.waived.has(i) && !isBot(this.av(i));
    if (i.op !== 'callm' || !(HOW[i.x.key] > 0) || i.a.length > 1 || this.em.main) return false;
    return (this.av(i.a[0]).f & this.av(i).f & O) !== 0 && this.a.onlyWalked(this.v, i) && loops(i.uses[0]) && !this.readBefore(i);
  };
  B.gives = function (i) { return join(this.av(i), ANY); };
  // what a loop or pattern goes over, and how
  B.goesOver = function (g) {
    let x = this.walked.get(g);
    if (!x) {
      const [ from ] = g.a, asks = this.asks(from) ? from.x.key : null, walks = !asks && this.walks(from), base = walks || asks ? from.a[0] : from, how = walks ? from.x.key : null;
      const av = walks ? withFlags(this.av(base), 0) : this.over(g, this.itself(g, { av: asks ? this.gives(from) : this.av(base) })).av;
      this.walked.set(g, x = { base, how, asks, args: av.f === ARGS, ...this.kindsOf(av, how, loops(g), asks ? null : base.t, asks) });
    }
    return x;
  };
  B.overText = function (i) { return i.a[0].x.name === 'getiter' && onlyText(this.goesOver(i.a[0])); };
  // whether only some of what g goes over has an iterator of the program, whose calls are instructions
  B.mixed = function (g) { const own = this.a.tellsOwn(g); return own !== null && !this.isConst(own); };
  // whether a loop needs the number of its round
  B.counts = function (g) {
    if (g.x.name !== 'getiter') return false;
    const { args, typed, array, own } = this.goesOver(g);
    return args || typed || array || own.some(type => type in ELEMENTS);
  };
  // the array a loop reads the elements of by number
  B.countedOver = function (i) { return i.op === 'rt' && (i.x.name === 'iterstep' || i.x.name === 'itervalue') && this.counts(i.a[0]) && !this.mixed(i.a[0]) && !this.goesOver(i.a[0]).asks ? this.goesOver(i.a[0]).base : null; };
  // whether nothing it does can change an array
  B.iterQuiet = function (i) {
    const g = i.x.name === 'getiter' ? i : i.a[0];
    if (g.x.name !== 'getiter' || i.x.name === 'iterrest') return false;
    if (this.findsAll(g.a[0])) return true;
    const { array, record } = this.goesOver(g);
    return !array && !record;
  };
  // whether the general version may do it once more
  B.iterAgain = function (i) {
    const { name } = i.x, g = name === 'getiter' ? i : i.a[0];
    if (name === 'iternext' || name === 'iterrest' || this.slow.folded.has(g.a[0]) && g.a[0].op === 'callm' && name === 'getiter') return false;
    if (this.slow.folded.has(g) || this.slow.folded.has(i)) return true;
    const it = this.goesOver(g), { args, typed, array, str, own, record } = it;
    if (args) return true;
    if (name === 'iterstep') return !array && !str && !record && !own.some(isTable);
    return name === 'itervalue' ? !((typed || array) && it.how === 'entries') && !own.some(type => howOf(it, type) === 'entries') : !record;
  };
  // the iterator a value stands for: a pair that isn't made is what gave it, a generator nothing went over yet the call
  B.openIter = function (x) {
    if (/^call/.test(x.op)) return this.placed(x) && x;
    if (x.op !== 'rt') return null;
    const pair = this.folded.has(x);
    return x.x.name === 'getiter' ? pair ? x.a[0].a[0] : x : pair ? x.a[0] : null;
  };
  B.openIters = function (e) { return new Set(e.live.map(x => this.openIter(x)).filter(Boolean)); };
  // the variables of one, with those for what its last step gave while that's still used
  B.openVars = function (g, e) {
    if (g.op !== 'rt') return [ this.placed(g) ].map(p => [ p.type, p.name ]);
    const it = this.iterFor(g), vars = [], counts = this.counts(g) && g.uses.some(u => u.x.name === 'iterstep'), match = this.hitTaken(g);
    if (match) return [ [ this.hit(match).type, this.hitAt(match) ] ];
    if (it.place) return [ [ it.place.type, it.place.name ] ];
    if (it.av.f === ARGS) return counts ? vars : [ [ 'u32', it.at ] ];
    const { typed, array, str, own, record } = it.k, tables = own.some(isTable);
    if (!sole(it.k) || own.length) vars.push([ 'int', it.kind ]);
    vars.push([ 'u64', it.of ]);
    if (!counts || str || tables) vars.push([ 'u32', it.at ]);
    if (tables) vars.push([ 'u32', it.list ]);
    if (own.includes('Pair')) vars.push([ 'u64', it.val ], [ 'u64', it.half ]);
    if (!this.untaken(g, e)) return vars;
    if (array || str || record || tables) vars.push(it.char ? [ 'int', it.char ] : [ 'u64', it.val ]);
    if (typed && it.how === 'entries') vars.push([ CTYPE[this.elemOf(it, 0).rep], it.elem ]);
    own.forEach((type, n) => { if (!isTable(type) && it.how === 'entries') vars.push([ CTYPE[ELEMENTS[type].rep], `${it.elem}_${n}` ]); });
    if (own.some(type => isTable(type) && howOf(it, type) === 'entries')) vars.push([ 'u64', it.half ]);
    return vars;
  };
  B.untaken = function (g, { i, after }) {
    const use = name => g.uses.find(u => u.x.name === name), step = use('iterstep'), value = use('itervalue'), at = x => x.b.ins.indexOf(x);
    if (!step || !value) return false;
    if (i.b === step.b) return at(i) > at(step);
    const last = Math.max(...(this.unpaired.has(value) ? value.uses : this.folded.has(value) ? value.uses[0].uses : [ value ]).map(u => u.b === value.b ? at(u) : Infinity));
    return i.b === value.b ? at(i) + after <= last : last === Infinity;
  };
  // and what the fast version has for them
  B.openAt = function (g, e) {
    const place = g.op === 'rt' ? this.slow.iterFor(g).place : this.placed(g);
    if (place) return [ [ 'u64', `(uintptr_t)&${place.name}` ] ];
    const it = this.iterFor(g), to = this.slow.iterFor(g);
    const match = this.slow.hitTaken(g);
    if (match) return [ [ 'u64', `(uintptr_t)&${this.hitOf(match, this.hit(match).type)}` ] ];
    // kinds only this one can tell
    const at = x => to.k.own.indexOf(isTable(x) && to.k.own.includes('Table') ? 'Table' : x);
    for (const x of it.k.own) if (at(x) < 0) to.k.own.push(x);
    const has = name => this.moreVars?.has(name) ? name : '0';
    return this.slow.openVars(g, e).map(([ type, name ]) => {
      const { own } = it.k, kind = own.map(x => 4 + at(x)), of = own.indexOf(to.k.own[name.slice(it.elem.length + 1)]);
      if (name === to.kind) return [ type, sole(it.k) ? String(it.k.typed ? 0 : it.k.array ? 1 : it.k.str ? 2 : kind[0]) : kind.reduceRight((r, k, n) => k === 4 + n ? r : `(${name} == ${4 + n} ? ${k} : ${r})`, name) ];
      if (name === to.val && it.char) return [ type, `chr_text(${has(it.char)})` ];
      return [ type, name.startsWith(it.elem + '_') ? of < 0 ? '0' : has(`${it.elem}_${of}`) : has(name) ];
    });
  };
  B.iterInfo = function (i) {
    const [ from ] = i.a;
    // one pair, its halves are there
    if (this.folded.has(from) && from.op === 'rt') { const it = this.iterOf(from); return { pair: this.halves(it, it.k.typed ? 0 : it.k.array ? 1 : 4) }; }
    if (i.x.name === 'asynciter') return this.iterOn(i.id, OBJECT, null);
    const place = this.placed(from) ?? this.placed(i);
    if (place) return { av: BOT, k: NONE, how: null, place };
    const it = this.waived.has(from) ? this.iterOn(i.id, this.over(i, this.itself(i, { av: this.gives(from) })).av, null, true, null, from.x.key)
      : this.folded.has(from) ? this.iterOn(i.id, withFlags(this.av(from.a[0]), 0), from.x.key, loops(i)) : this.iterOn(i.id, this.over(i, this.itself(i, { av: this.av(from) })).av, null, loops(i), from.t);
    if (this.unpaired.has(from)) it.k.own.push('Pair');
    return it;
  };
  // iterators and pairs only made to be taken apart
  B.findWalks = function () {
    this.unpaired = new Set();
    this.waived = new Set();
    if (!this.c.ssa.ops.has('rt') && !this.c.ssa.ops.has('callm')) return;
    for (const i of this.c.ssa.instrs) {
      if (!this.v.reach[i.b.id] || !this.used.has(i)) continue;
      if (this.asks(i)) { this.folded.add(i); this.waived.add(i); }
        else if (this.walks(i)) this.folded.add(i);
      if (i.op === 'callm' && i.x.key === 'join') this.unsplit(i);
      if (i.op !== 'rt' || i.x.name !== 'itervalue' || i.uses.length !== 1 || this.link.ownArrayIterator() || this.slow && !this.slow.folded.has(i) && !this.slow.unpaired.has(i)) continue;
      const [ of ] = i.a, from = this.av(of.a[0]);
      if (from.o.some(x => x.sent) || this.a.opens(this.v, of, from)) continue;
      const [ u ] = i.uses;
      if (u.op !== 'rt' || u.x.name !== 'getiter' || !u.uses.every(x => x.op === 'rt' && (x.x.name === 'iternext' || x.x.name === 'iterclose'))) continue;
      const it = this.iterOf(i), { k: { typed, array, str, own, record }, how } = it;
      if (!str && !record && typed + array + own.length === 1 && (how ?? (own[0] === 'Map' && 'entries')) === 'entries') { if (!this.slow?.unpaired.has(i)) this.folded.add(i).add(u); }
        // only the running loop knows whether it is one
        else if (own.includes('Table') && howOf(it, 'Table') === 'entries' && !this.slow?.folded.has(i) && !this.a.opens(this.v, u, this.av(i))) this.unpaired.add(i);
    }
  };
  // at most how many there are to go over, 0 when only that tells
  const count = (b, kind, type) => kind === 0 ? `LEN((u32)${b})` : kind < 3 ? `SLEN(${b})` : type in ELEMENTS ? `(BUFLEN((u32)${b}) > 0 ? BUFLEN((u32)${b}) : 0)` : `(PORF_ARR_LEN(*(u32*)(MEM + (u32)${b})) - *(i32*)(MEM + (u32)${b} + 16))`;
  B.countOf = function (v, how) {
    if (v.av.f === ARGS) return this.argCount();
    if (v.i && this.placed(v.i) || v.av.o.some(x => isTyped(x) && x.kind !== 'array')) return '0';
    const k = this.kindsOf(v.av, how, false, v.t), only = sole(k), b = only ? this.em.conv(v, 'box') : this.temp('u64', this.em.conv(v, 'box')), list = tests(this.em, b, k).map(([ t, n ]) => [ t, count(b, n, k.own[n - 4]) ]);
    return only ? list[0][1] : `(${list.map(([ t, n ]) => `${t} ? ${n} : `).join('')}0)`;
  };
  // how much an array literal gets after its own elements, as far as that can be told by now, null when it can't
  B.roomOf = function (i) {
    const { ins } = i.b, parts = [];
    let single = 0;
    for (const x of i.uses) if (x.op === 'rt' && x.a[0] === i && x.x.name.startsWith('push')) {
      if (x.x.name !== 'pushall') { single++; continue; }
      const own = this.a.tellsOwn(x);
      if (own && constOf(this.av(own))?.v !== false) continue;
      const how = this.folded.has(x.a[1]) ? x.a[1].x.key : null, from = how ? x.a[1].a[0] : x.a[1];
      if (this.isConst(from) || (from.b === i.b ? ins.indexOf(from) < ins.indexOf(i) : this.dominates(from.b, i.b))) parts.push(this.countOf(this.val(from), how));
    }
    return parts.some(x => x !== '0') ? [ ...parts, single ].join(' + ') : null;
  };
  // for so many more, which are undefined until they are written
  B.reserve = function (arr, n) {
    const c = arr.av.o[0], a = `(u32)${arr.code}`;
    if (!c || !isTyped(c)) return this.line(`if ((u32)PORF_ARR_LEN(${a}) + ${n} > (u32)PORF_ARR_CAP(${a})) porf_arr_grow(${a}, (u32)PORF_ARR_LEN(${a}) + ${n});`);
    const kind = KIND[this.layout.repOf(this.layout.group(c.elem))];
    this.line(`if (LEN(${a}) + (u64)${n} > CAP(${a})) arr_more(${a}, ${kind}, LEN(${a}), LEN(${a}) + (u64)${n});`);
  };
  // one that gets its elements next. room: for how many, when that is known
  B.emptyArray = function (av, room) {
    const [ c ] = av.o;
    if (!isTyped(c)) {
      this.link.uses(TYPES.array);
      return { av, rep: 'box', code: `(${ARRAY_B} | ${this.temp('u32', `porf_arr_new(0, ${room ?? 0})`)})` };
    }
    const code = this.temp('u32', room ? `arr_new(${c.cid}, ${c.size}, ${KIND[this.em.rep(c.elem)]}, 0, ${room})` : this.newArray(c, 0, true, undefined, true));
    this.initMore(c, code);
    return { av, rep: 'ref', code };
  };
  B.arrayFrom = function (i) {
    const x = i.a[1], walked = this.folded.has(x), v = walked ? this.receiver(x) : this.val(x), how = walked ? x.x.key : null, n = this.countOf(v, how), a = this.emptyArray(this.av(i), n === '0' ? null : n);
    this.appendAll(i.id, a, v, how);
    this.assign(i, a);
  };
  // all of it at once, unless something has to be asked for the next one
  B.appendAll = function (id, arr, v, how) {
    if (v.av.f === ARGS) return this.eachListed(v, 0, x => this.append(arr, x));
    const place = v.i && this.placed(v.i);
    if (place) return this.appendEach({ av: BOT, k: NONE, how, place }, arr);
    const it = this.iterStart(id, v, how), { typed, array, str, own, record } = it.k, none = { typed: false, array: false, str: false, own: [], record: false }, parts = [];
    const add = (kind, k) => parts.push([ kind, () => {
      const type = own[kind - 4], one = { ...it, elem: `${it.elem}_${kind}`, k: { ...none, ...k } };
      if (kind !== 3) {
        if (howOf(it, type) !== 'entries') return this.line(`${this.more(arr, it, kind)}((u32)${arr.code}, ${it.of});`);
        this.reserve(arr, count(it.of, kind, type));
      }
      this.appendEach(one, arr);
    } ]);
    if (typed) add(0, { typed });
    if (array) add(1, { array });
    if (str) add(2, { str });
    own.forEach((x, n) => add(4 + n, { own: [ x ] }));
    if (record) add(3, { record });
    this.cases(it, parts);
  };
  B.appendEach = function (it, arr) {
    this.line('for (;;) {');
    this.line(`if (${this.iterStep(it)}) break;`);
    this.iterValue(it, x => this.append(arr, x));
    this.line('}');
  };
  B.more = function (arr, it, kind) {
    const { em, layout } = this, c = arr.av.o[0], g = c && isTyped(c) ? layout.group(c.elem) : null, rep = g ? layout.repOf(g) : 'box', w = EACH[rep];
    const type = it.k.own[kind - 4], table = kind > 3 && !(type in ELEMENTS), keys = it.how === 'keys' && !table, to = { ...arr, code: 'ta' };
    // v: the one at k, of n in e
    let n = count('ts', kind, type), v = any('e[k]'), e = 'const u64* const e = (const u64*)(MEM + PORF_ARR_ENT(p));', from = '';
    if (keys) { v = { av: LENGTH, rep: 'i32', code: '(i32)k' }; e = ''; }
      else if (kind === 0) {
        from = layout.group(this.arrays(it.av)[0].elem).id;
        v = this.elemOf(it, 0, 'e[k].v'); e = `const struct G${from}* const e = (const struct G${from}*)P(ELS(p), 8);`;
      } else if (kind === 2) { v = any('STR_B(porf_char_str(SCHARS(ts)[k]), 0)', STRING); e = ''; }
      else if (table) {
        const first = it.how === 'keys' || type === 'Set';
        v = { ...this.halves({ ...it, how: 'entries' }, kind)[first ? 0 : 1], code: 'e[k]' };
        e = `const u32 l = *(u32*)(MEM + p), gone = *(u32*)(MEM + p + 16); const u64* const q = (const u64*)(MEM + PORF_ARR_ENT(l)); const u64* const e = ${first ? 'q' : '(const u64*)(MEM + PORF_ARR_ENT(*(u32*)(MEM + p + 4)))'};`;
      } else if (kind > 3) { v = this.loaded(type, 'e[k].v'); e = `const struct El_${ELEMENTS[type].c}* const e = (const struct El_${ELEMENTS[type].c}*)P(BUFELS(p), 0);`; }
    if (kind > 3 && !table) n = `(u32)(UNLIKELY(BUFLEN(p) < 0 || PORF_VIEW_GONE(p)) ? ${em.viewLength()}(ts) : BUFLEN(p))`;
    const item = isBot(v.av) ? null : em.conv({ ...v, code: 'x' }, rep, told(g));
    return em.helper(`#more ${[ 'typed', 'array', 'text' ][kind] ?? type}${from} ${it.how ?? ''} ${g?.id} ${item}`, [ { name: '#a', type: C.u32 }, { name: '#s', type: C.u64 } ], C.none, b => {
      if (item === null) return;
      const refs = (rep === 'ref' || rep === 'box') && (v.rep === 'ref' || v.rep === 'box') && kind !== 2, tell = rep === 'ti' && v.rep !== 'i32' && v.rep !== 'b', dense = kind === 1 && !keys;
      const put = at => `{ const ${CTYPE[v.rep]} x = ${v.code}; const ${CTYPE[rep]} y = ${item}; out[${at}]${g ? '.v = y' : ' = y ? y : JV_ZERO_BITS'};${tell ? ' ints &= ISI(y);' : ''} }`;
      const each = (step, body) => { b.line(`for (${step}) {`); body(); b.append(to, any('x', kind === 2 ? STRING : undefined)); b.line('}'); };
      b.line(`const u32 p = (u32)ts, m = ${n}; ${e}`);
      b.line('if (!m) return;');
      if (isWord(v.rep) && rep === 'box') {
        // each can get a block
        b.reserve(to, 'm');
        b.line(`for (u32 k = 0; k < m; k++) { const ${CTYPE[v.rep]} x = ${v.code};`);
        b.append(to, { ...v, code: 'x' });
        b.line('}');
        return;
      }
      if (kind === 2) {
        b.line('if (SWIDE(ts)) {');
        b.reserve(to, 'm');
        each('u32 k = 0; k < m;', () => b.line('const u64 x = str_point_at(ts, k); k += SLEN(x);'));
        b.line('return;');
        b.line('}');
      }
      if (g) {
        b.line('const u32 n = LEN(ta);');
        b.line(`if ((u64)n + m > CAP(ta)) arr_more(ta, ${KIND[rep]}, n + m, (u64)n + m);`);
        b.line(`const u32 to = ELS(ta), at = to + 8 + n * ${w}; struct G${g.id}* const out = (struct G${g.id}*)P(at, 0);`);
      } else b.line('const u32 n = (u32)PORF_ARR_LEN(ta), to = n + m > (u32)PORF_ARR_CAP(ta) ? porf_arr_grow(ta, n + m) : PORF_ARR_ENT(ta), at = to + n * 8; u64* const out = (u64*)P(at, 0);');
      if (tell) b.line('int ints = 1;');
      if (dense) {
        b.line('u32 k = 0; const u32 cap = (u32)PORF_ARR_CAP(p), have = m < cap ? m : cap;');
        b.line(`for (; k < have; k++) { if (UNLIKELY(!e[k] || (e[k] & (JV_PATTERN | 1ull << 42)) == (JV_PATTERN | 1ull << 42))) break; ${put('k')} }`);
        if (g) b.line(`if (k < m) arr_clear(ta, ${KIND[rep]}, n + k, n + m);`);
      } else {
        if (table) b.line(`if (UNLIKELY(gone)) { const u32 end = m + gone; for (u32 i = 0, k = *(u32*)(MEM + p + 20); k < end; k++) if (q[k] != ~0ull) { ${put('i')} i++; } } else`);
        b.line(`for (u32 k = 0; k < m; k++) ${put('k')}`);
      }
      b.line(`${g ? 'LEN' : 'PORF_ARR_LEN'}(ta) = n + ${dense ? 'k' : 'm'};`);
      if (tell) b.line('if (!ints) ELKIND(to) &= ~INTS;');
      if (refs) b.line(`${g ? 'WBS' : 'WBG'}(ta, to, at - to, m * ${w});`);
      if (dense) each('; k < SLEN(ts); k++', () => b.line(`u64 x = arr_bits(p, k); if (x == JV_UNDEFINED_BITS) x = ${em.iterHole()}(ts, (i32)k);`));
    });
  };
  B.append = function (arr, v, i = null) {
    this.split(arr, o => i ? this.pushelem(o.code, this.arrays(o.av), v, i) : this.putelem(o.code, this.arrays(o.av), `LEN(${o.code})`, v, true), o => {
      this.line(this.near ? `arr_append((u32)${o.code}, ${this.em.conv(v, 'box')});` : `(void)porf_arr_push((u32)${o.code}, ${this.jv(v)});`);
    });
  };

  // the own properties of a class and where they are, to dispatch on
  B.ownOf = function (c, o, own = true, but = []) {
    const list = this.a.keysOf(c, [], own).filter(k => !but.includes(k)).map(k => {
      const held = this.a.heldBy(c, o.av.inst, k), x = held ? this.constSource(held) : this.source(c, k, o.code);
      return [ k, x ];
    });
    return { text: JSON.stringify(list.map(([ k, x ]) => [ k, x.text ])), v: list.map(([ k, x ]) => [ k, x.v ]) };
  };
  // done(key, value) for each, in order
  B.fetch = function (i, list, classes, o, done) {
    for (const [ k, x ] of list) this.found(i, x, classes, o, v => done(k, v.effect ? { av: v.av, rep: v.rep, code: this.temp(CTYPE[v.rep], v.code) } : v));
  };
  B.eachOwn = function (i, v, done) {
    this.split(v, o => this.dispatch(o.av.o, o.code, c => this.ownOf(c, o), (list, classes) => this.fetch(i, list, classes, o, done)), () => {});
  };
  // whether nothing happened since the object it copies into was made
  B.untouched = function (i) {
    const [ o ] = i.a, { ins } = i.b, quiet = x => /^(const|param|getvar|refine)$/.test(x.op) && !this.holdsPart(x) || x.op === 'rt' && x.x.name === 'objspread' && !this.isGeneral(x) && !this.av(x.a[1]).o.some(c => c.accessors) && !this.makesTexts(this.av(x.a[1]));
    return o.op === 'object' && o.b === i.b && ins.slice(ins.indexOf(o) + 1, ins.indexOf(i) + 1).every(quiet) && 'only';
  };
  B.helperOp = function (i, name) {
    const v = n => this.val(i.a[n]), done = r => this.assign(i, r), { em } = this;
    const skip = !this.used.has(i) || this.known(i);
    switch (name) {
      case 'own': {
        if (skip) return;
        const { own } = this.v.nodes[i.id], is = code => done({ av: BOOLEAN, rep: 'b', code });
        return this.split(v(0), o => is(`(${this.among(`CID(${o.code})`, own, o.av.o)})`), () => is('0'));
      }
      case 'isobject': {
        const x = v(0), otherwise = this.throwText('TypeError', i.x.otherwise);
        if (x.av.f & ~O) this.line(x.av.f & O || x.av.o.length ? `if (UNLIKELY(${x.rep === 'ref' ? `${x.code} < 2` : `!ISOBJECT(${em.conv(x, 'box')})`})) ${otherwise}` : otherwise);
        return;
      }
      case 'getiter': {
        const [ x, own ] = i.a, walked = this.folded.has(x);
        if (own && isBot(this.av(i)) || this.folded.has(i) || this.placed(x)) return;
        if (this.waived.has(x)) return this.iterAsked(i, x);
        if (this.mixed(i)) {
          this.line(`if (!${em.conv(v(1), 'b')}) {`);
          const it = this.iterStart(i.id, this.open(i, this.itself(i, v(0))), null, loops(i));
          return this.line(it.k.record ? `} else ${it.kind} = 0;` : '}');
        }
        if (this.hitTaken(i)) return this.av(x).f ? this.line(`if (UNLIKELY(${this.hitAt(x)}.s < 2)) ${this.throwText('TypeError', 'value is not iterable')}`) : undefined;
        const from = walked ? this.receiver(x) : this.open(i, this.itself(i, v(0)));
        if (this.placed(i)) return;
        const entry = this.unpaired.has(x) && this.iterFor(x.a[0]), it = this.iterFor(i);
        if (entry) this.line(`if (PORF_TABLES && ${entry.half}) { ${it.kind} = ${4 + it.k.own.indexOf('Pair')}; ${it.at} = 0; ${it.val} = ${entry.val}; ${this.variableOf('u64', it.half)} = ${entry.half}; } else {`);
        this.iterStart(i.id, from, walked ? x.x.key : null, loops(i));
        if (entry) this.line('}');
        return;
      }
      case 'iterstep': {
        const it = this.iterOf(i), held = it.how !== 'entries' && i.a[0].uses.some(u => u.op === 'rt' && u.x.name === 'itervalue' && this.held(u));
        if (it.view?.kind && !this.clean.steady) this.line(`if (UNLIKELY(!${it.view.n})) ${this.fall(i)}`);
        return done({ av: BOOLEAN, rep: 'b', code: this.iterStep(it, true, held ? 'arr_bits_object' : 'arr_bits') });
      }
      case 'itervalue': {
        if (skip || this.folded.has(i)) return;
        const it = this.iterOf(i);
        if (it.place?.finds) return done(this.foundOne(it.place.finds, i));
        const ints = this.clean && it.view?.m && this.fast && this.v.checks.has(i);
        if (ints && !this.clean.steady) this.line(`if (UNLIKELY(${it.n} >= ${it.view.m})) ${this.fall(i)}`);
        return this.iterValue(it, done, ints ? this.av(i) : null, this.unpaired.has(i));
      }
      case 'iternext': {
        const match = this.hitTaken(i.a[0]);
        if (match) return this.ofHit(i, match);
        const it = this.iterOf(i);
        if (it.pair) return skip ? undefined : done(it.pair[i.x.at] ?? em.constV(undefined));
        if (it.av.f === ARGS) return skip ? undefined : done(this.argAt(i.x.at));
        // one that is done stays so
        const t = 'x' + this.temps++, over = this.iterOver(it);
        this.line(`int ${t} = 1;`);
        this.line(over ? `if (!(${over})) {` : '{');
        this.line(`${t} = ${this.iterStep(it, false)};`);
        this.line('}');
        if (skip) return;
        this.line(`if (${t}) {`);
        if (this.sure(i)) this.line('__builtin_unreachable();'); else done(em.constV(undefined));
        this.line('} else {');
        this.iterValue(it, done);
        this.line('}');
        return;
      }
      case 'iterrest': {
        const it = this.iterOf(i), c = this.av(i).o[0], arr = isTyped(c) ? { av: objOf(c), rep: 'ref', code: this.typedArray(c, []) } : any(this.boxArray([]), objOf(c));
        if (it.av.f === ARGS) { this.eachListed(it, i.x.at, x => this.append(arr, x)); return done(arr); }
        this.line(it.k.own.length ? `while (!(${this.iterOver(it)})) {` : 'for (;;) {');
        this.line(`if (${this.iterStep(it, false)}) break;`);
        this.iterValue(it, x => this.append(arr, x));
        this.line('}');
        if (it.k.record) this.line(`if (${it.kind} == 3) porf_iter_unlink();`);
        return done(arr);
      }
      case 'iterclose': { const it = this.iterOf(i); return it.pair ? undefined : this.iterClose(it); }
      case 'asynciter': {
        const id = i.id, rec = this.variableOf('u64', `io${id}`);
        this.variableOf('u64', `iv${id}`); this.variableOf('int', `ik${id}`);
        this.line(`${rec} = ${this.builtin('__Porffor_iterator_getAsync', [ v(0) ]).code}; porf_iter_link(porf_unpack(${rec}));`);
        this.link.include('__Porffor_iterator_close');
        this.line(`ik${id} = arr_bits((u32)${rec}, 3) == BD(2.0);`);
        return;
      }
      case 'asyncnext': {
        const id = i.a[0].id, t = 'x' + this.temps++;
        this.line(`u64 ${t};`);
        this.line(`if (ik${id}) {`);
        this.line(`${t} = ${this.builtin('__Porffor_iterator_nextAsync', [ any(`io${id}`) ]).code};`);
        this.line('} else {');
        this.line(`${t} = ${this.builtin('__Porffor_iterator_step', [ any(`io${id}`) ]).code};`);
        this.line('}');
        return done(any(t));
      }
      case 'asyncdone': {
        const id = i.a[0].id, t = 'x' + this.temps++, got = this.temp('u64', em.conv(v(1), 'box'));
        this.line(`if (ik${id}) {`);
        this.line(`iv${id} = ${this.builtin('__Porffor_iterator_stepAsync', [ any(`io${id}`), any(got) ]).code};`);
        this.line(`} else iv${id} = ${got};`);
        this.line(`const int ${t} = ${recordDone({ of: `io${id}` })}; if (${t}) porf_iter_unlink();`);
        return done({ av: BOOLEAN, rep: 'b', code: t });
      }
      case 'asyncclose': {
        const id = i.a[0].id;
        this.line('porf_iter_unlink();');
        return done(this.builtin('__Porffor_iterator_closeAsync', [ any(`io${id}`) ]));
      }

      case 'objspread': {
        if (this.firstCopies?.has(i)) return this.newCopy(this.firstCopies.get(i), v(1));
        if (this.isGeneral(i)) return this.builtinVoid('__Porffor_object_spread', [ v(0), v(1) ]);
        const to = v(0), made = this.untouched(i);
        return this.eachOwn(i, v(1), (k, x) => this.define1(to, k, x, made));
      }
      case 'setproto': {
        const p = any(this.temp('u64', em.conv(v(1), 'box')), v(1).av);
        this.line(`if (ISOBJECT(${p.code}) || ${p.code} == NULL_B) {`);
        this.builtinVoid('__Porffor_object_setPrototype', [ v(0), p ]);
        this.line('}');
        return;
      }
      case 'objrest': {
        if (this.isGeneral(i)) return this.genericRest(i);
        const from = { ...v(0), av: withFlags(v(0).av, ~NIL) }, but = i.a.slice(1).map(k => String(constOf(this.av(k)).v));
        this.a.at = this.c;
        return this.split(from, o => this.dispatch(o.av.o, o.code, c => {
          const own = this.ownOf(c, o, true, but), cls = this.a.restCls(i, c);
          return { text: cls.id + own.text, v: [ cls, own.v ] };
        }, ([ cls, list ], classes) => {
          const calls = list.some(([ , x ]) => x.getter), av = objOf(cls);
          if (skip && !calls) return;
          const to = isTyped(cls) ? { av, rep: 'ref', code: this.temp('u32', `${em.allocator(cls)}()`) } : any(this.temp('u64', em.conv(this.gen({ type: 'ObjectExpression', properties: [] }), 'box')), av);
          this.fetch(i, list, classes, o, (k, x) => this.define1(to, k, x, !calls && !this.makesTexts(o.av) && 'only'));
          if (!skip) done(to);
        }), () => {});
      }
      case 'tokey': return skip ? undefined : v(0).av.f === S && !v(0).av.o.length ? done(v(0)) : done(this.builtin('__ecma262_ToPropertyKey', [ v(0) ], strict));
      case 'defelem': case 'defmethod': {
        const k = v(1).av.sym ? { v: symbolName(v(1).av.sym) } : constOf(v(1).av), key = k && !/^\d/.test(k.v);
        if (name === 'defelem') return key ? this.define1(v(0), String(k.v), v(2)) : this.builtinVoid(i.a[0].op === 'this' ? '__Porffor_object_initElement' : '__Porffor_object_expr_init', [ v(0), v(1), v(2) ]);
        return this.defMethod(v(0), key ? literal(String(k.v)) : v(1), v(2), { kind: i.x.kind, e: !!i.x.e });
      }
      case 'setname': {
        const f = v(0);
        if (skip) return;
        if (!f.av.f && f.av.o.every(x => typeof x.fn?.title === 'string')) return done(f);
        this.split(f, f => done(f), f => {
          this.builtinVoid('__Porffor_function_setName', [ f, v(1), em.constV(i.x.prefix) ]);
          done(f);
        });
        return;
      }
      case 'room': {
        if (skip) return;
        const av = this.av(i), n = this.temp('u32', `porf_room(${this.f64(v(0))})`);
        return done(isTyped(av.o[0]) ? { av, rep: 'ref', code: this.typedArray(av.o[0], [], n) } : any(`(${ARRAY_B} | (u64)porf_arr_new(0, ${n}))`, av));
      }
      case 'push': this.near = this.often(i); this.append(v(0), v(1), i); this.near = false; return;
      case 'gap': return;
      case 'revoke': this.builtinVoid('__Porffor_proxy_revoke', [ v(0) ]); return;
      case 'tablekeys': case 'tablefirst': case 'tableforward': case 'tablenext': case 'tablekey': case 'tablevalue': {
        if (skip) return;
        this.link.include('__Porffor_hashtableNew');
        const av = this.av(i), m = `(u32)${em.conv(v(0), 'box')}`, at = () => em.conv(v(i.a.length - 1), 'i32');
        switch (name) {
          case 'tablekeys': return done(any(`(${ARRAY_B} | (u64)PORF_TABLE(${m})->keys)`, av));
          case 'tablefirst': return done({ av, rep: 'i32', code: `(i32)PORF_TABLE(${m})->first` });
          case 'tableforward': return done({ av, rep: 'i32', code: `(i32)${em.tableForward()}(${m}, (u32)${em.conv(v(1), 'box')}, ${at()})` });
          case 'tablenext': em.needs(ENTRY); return done({ av, rep: 'i32', code: `entry_from(${m}, (u32)${at()})` });
        }
        return done(any(`*(jsbits*)(MEM + PORF_TABLE(${m})->${name === 'tablekey' ? 'key' : 'val'} + ((u32)${at()} << 3))`, av));
      }
      case 'pushhole': return this.split(v(0), o => this.append(o, em.constV(undefined)), o => {
        this.append(o, em.constV(undefined));
        this.line(`*(u64*)(MEM + *(u32*)(MEM + (u32)${o.code} + 4) + (SLEN(${o.code}) - 1) * 8) = 0;`);
      });
      case 'pushall': {
        const x = i.a[1], walked = this.folded.has(x);
        return this.appendAll(i.id, v(0), walked ? this.receiver(x) : this.open(i, this.itself(i, v(1))), walked ? x.x.key : null);
      }
      case 'restargs': return skip || this.c.argc !== null || this.c.any ? undefined : done(this.listGiven('rest', this.av(i)));
      case 'coercible': {
        if (this.early.has(i)) return this.readEarly(i);
        if (this.asksNil(i)) this.throwNil(v(0), i);
        return;
      }
      case 'given': for (const [ o, k ] of i.x.list) this.given(o, k); return;
      case 'constwrite': return this.line(this.throwText('TypeError', `Assignment to constant variable '${i.x.key}'`));
      case 'badprivate': return this.line(this.throwText('TypeError', `Private element ${i.x.key} ${i.x.why}`));
      case 'badassign': return this.line(this.throwText('ReferenceError', 'Invalid left-hand side in assignment'));
      case 'setglobal': {
        const x = any(this.temp('u64', em.conv(v(0), 'box')), v(0).av);
        if (i.x.strict && !this.a.realm.globals.has(i.x.key)) {
          const has = this.gen({ type: 'BinaryExpression', operator: 'in', left: literal(i.x.key), right: ident('globalThis') }, BOOLEAN);
          this.line(`if (!${em.conv(has, 'b')}) ${this.throwText('ReferenceError', `${i.x.key} is not defined`)}`);
        }
        return this.genVoid({ type: 'AssignmentExpression', operator: '=', left: memberAt(ident('globalThis'), literal(i.x.key)), right: this.operand(x) });
      }
      case 'delglobal': return this.give(i, { type: 'UnaryExpression', operator: 'delete', prefix: true, argument: memberAt(ident('globalThis'), literal(i.x.key)) });
      case 'superget': {
        const home = v(0), self = v(1), k = constOf(v(2).av);
        if (skip && k && !(this.av(i).f & O) && !home.av.o.some(x => x.protoSlot ? x.protoSlot.av.f & NIL : !x.proto)) return;
        const from = proto => {
          const p = k ? proto : any(this.temp('u64', em.conv(proto, 'box'))), key = k ? v(2) : any(this.temp('u64', em.conv(this.builtin('__ecma262_ToPropertyKey', [ v(2) ]), 'box')));
          done(this.builtin('__Porffor_object_getWithReceiver', [ p, key, self ], this.full(i)));
        };
        return this.split(home, h => this.dispatch(h.av.o, h.code, c => this.parent(c, h.code), p => this.split(p,
          q => this.dispatch(q.av.o, q.code, c => this.source(c, String(k.v), q.code), r => {
            if (r?.getter) return isBot(r.getter.av) ? done(em.constV(undefined)) : this.callValue(i, r.getter, self, [], done);
            done(r);
          }),
          q => from(q))), h => from(this.builtin('__Object_getPrototypeOf', [ h ])));
      }
      case 'superset': {
        const how = this.c.nodes[i.id]?.sets, name = String(constOf(v(2).av)?.v);
        if (how === 'own') return this.setprop(i, name, v(3), v(1));
        if (how) return this.dispatch(v(0).av.o, v(0).code, c => this.parent(c, v(0).code), p => this.dispatch(p.av.o, p.code, c => {
          const f = this.accessor(c, name);
          return { text: `set${f.id} ${c.id}`, v: { sets: this.live(c, f.setter, p.code), of: f.cls } };
        }, f => this.callSetter(i, name, f.sets, v(1), v(3), f.of)));
        const p = any(this.temp('u64', em.conv(this.builtin('__Object_getPrototypeOf', [ v(0) ]), 'box')));
        this.line(`if (UNLIKELY(${p.code} == NULL_B)) throw_nil(1, ${this.propertyOf(i)}, 1);`);
        const key = constOf(v(2).av) ? v(2) : any(this.temp('u64', em.conv(this.builtin('__ecma262_ToPropertyKey', [ v(2) ]), 'box')));
        const ok = this.builtin('__Porffor_object_setWithReceiver', [ p, key, v(3), v(1) ], BOOLEAN);
        if (!this.f.strict) return this.line(`(void)${em.conv(ok, 'b')};`);
        this.line(`if (UNLIKELY(!${em.conv(ok, 'b')})) {`);
        this.builtinVoid('__Porffor_object_refuseWrite', [ v(1), key, p ]);
        return this.line('}');
      }
      case 'protoget': {
        if (skip) return;
        return this.split(v(0), o => this.dispatch(o.av.o, o.code, c => this.parent(c, o.code), done),
          o => done(this.builtin('__Object_getPrototypeOf', [ o ], this.full(i))));
      }
      case 'thisonce': {
        const x = v(0);
        if (x.av.f !== TDZ || x.av.o.length) this.line(`if (UNLIKELY(${em.conv(x, 'box')} != TDZ_B)) ${this.throwText('ReferenceError', 'Super constructor may only be called once')}`);
        return;
      }
      case 'ctorret': {
        const r = v(0), self = v(1);
        const missing = `Must call super constructor in derived class before accessing 'this' or returning from derived constructor`;
        const own = () => {
          if (self.av.f & TDZ) this.line(`if (UNLIKELY(${em.conv(self, 'box')} == TDZ_B)) ${this.throwText('ReferenceError', missing)}`);
          if (!skip && !(self.av.f === TDZ && !self.av.o.length)) done({ ...self, av: withFlags(self.av, ~TDZ) });
        };
        if (r.av.f === U && !r.av.o.length) return own();
        const b = this.temp('u64', em.conv(r, 'box'));
        this.line(`if (ISOBJECT(${b})) {`);
        if (!skip && (r.av.o.length || r.av.f & O)) done(any(b, withFlags(r.av, O)));
        this.line(`} else if (${b} != JV_UNDEFINED_BITS) { ${this.throwText('TypeError', 'Derived constructors may only return object or undefined')} } else {`);
        own();
        this.line('}');
        return;
      }
      case 'privatein': {
        const o = v(0), has = o => done(this.builtin('__Porffor_private_in', [ o, em.constV(i.x.key) ], BOOLEAN));
        return this.split(o, o => this.dispatch(o.av.o, o.code, c => { const yes = this.a.owns(c, i.x.key); return { text: String(yes), v: yes }; }, yes => done(em.constV(yes))), o => {
          if (!(o.av.f & O) && !o.av.o.length) return this.line(this.throwText('TypeError', "Cannot use 'in' operator to search for a private field in a primitive"));
          has(o);
        });
      }
      case 'template': {
        if (skip) return;
        // all versions of a function share it
        const all = this.em.templates ??= new Map(), { quasis } = i.x.node.quasi;
        let at = all.get(i.x.node);
        if (at === undefined) {
          all.set(i.x.node, at = this.em.image.alloc(8));
          this.em.image.put(at, undefined, 'box');
        }
        this.line(`if (M(Raw8, IMG + ${at}, 0) == JV_UNDEFINED_BITS) {`);
        const cooked = [], raws = [];
        for (const { value } of quasis) { cooked.push(value.cooked === undefined || value.cooked === null ? ident('undefined') : literal(value.cooked)); raws.push(literal(value.raw)); }
        const a = this.gen({ type: 'ArrayExpression', elements: cooked }), raw = this.gen({ type: 'ArrayExpression', elements: raws });
        this.builtinVoid('__Object_freeze', [ raw ]);
        this.builtinVoid('__Porffor_object_class_method', [ a, em.constV('raw'), raw ]);
        this.builtinVoid('__Object_freeze', [ a ]);
        this.line(`M(Raw8, IMG + ${at}, 0) = ${a.code};`);
        this.line('}');
        return done(any(`M(Raw8, IMG + ${at}, 0)`, this.av(i)));
      }
      case 'toobject': return done(this.builtin('__ecma262_ToObject', [ v(0) ], OBJECT));
      case 'importmeta': return this.give(i, { type: 'MetaProperty' });
      case 'intrinsic': return this.give(i, { type: 'CallExpression', optional: false, callee: pathOf(i.x.callee), arguments: this.operands(this.args(i, 0)) });
      case 'import': return done(this.builtin('__Promise_reject', [ this.gen(ident('Promise')), this.gen({ type: 'NewExpression', callee: ident('TypeError'), arguments: [ literal('Dynamic import of an unknown module') ] }) ]));
      case 'rawout': return done(this.rawOut(i));
      case 'unsupported': throw new Error(`${i.x.why} are not supported yet`);
    }
    throw new Error('emit rt ' + name);
  };

  B.cType = function (b) {
    const t = this.em.main && b?.type ? declared(b.type) : null;
    if (t) return t.ir !== 'jsval' ? C[t.ir] : t.type === TYPES.number ? C.f64 : C.jsval;
    return b && doubles(b) ? C.f64 : this.link.cTypeOf(b);
  };

  // inline C sees copies of variables, written ones are copied back
  B.rawC = function (i) {
    const { quasis, expressions } = i.x.quasi, names = [], { heads } = this.em;
    if (heads.has(i)) return; // the other version of the program has put it there
    for (const x of expressions) {
      const n = names.length, v = this.val(i.a[n]), type = this.cType(x._b), same = expressions.findIndex(y => y._b && y._b === x._b);
      if (same < n && x._b) { names.push(this.rawName(i, same, type)); continue; }
      const name = this.rawName(i, n, type);
      if (type === C.jsval) this.line(`${name} = porf_unpack(${v.rep === 'x' ? 'JV_UNDEFINED_BITS' : this.em.conv(v, 'box')});`);
        else if (this.em.main) this.line(`${name} = ${type === C.f64 ? this.payload(v) : this.integer(v, type)};`);
        else this.line(`${name} = (${/64$/.test(type) ? type : 'i32'})${this.rawNumber(v)};`);
      names.push(name);
    }
    const text = this.link.rawC(this.f, i.x.tag.property.name, quasis.map((q, n) => q.value.raw + (names[n] ?? '')).join(''), names.length === 0);
    if (text !== null) { this.count++; this.lines.push(text); } else heads.add(i);
  };
  B.rawName = function (i, n, type) { return this.variableOf(type, `raw${i.id}_${n}`); };
  B.rawNumber = function (v) {
    if (v.rep === 'x') return '0';
    return this.odd(v) ? `box_num(${this.em.conv(v, 'box')})` : v.av.f & U && v.rep !== 'box' ? `${this.f64(v)}` : this.num(v).code;
  };
  B.rawOut = function (i) {
    const c = i.a[0], { expressions } = c.x.quasi, x = expressions[i.x.n];
    const n = expressions.findIndex(y => y._b === x._b), type = this.cType(x._b), l = this.rawName(c, n, type);
    if (isInt(i.t)) return { av: known(i.t), rep: repOf(i.t), code: `(${repOf(i.t)})${l}`, t: i.t };
    return type === C.jsval ? any(`porf_pack(${l})`) : { av: new AV(NUM | NZ, -Infinity, Infinity), rep: 'f64', code: `(double)${l}` };
  };

  B.callCoroutine = function (i, t, fv, thisv, args, done, opts) {
    const sig = this.em.signature(t), u = this.awaited(i);
    const list = opts?.list ? [] : args.map(v => this.arg(v)), all = opts?.list ? `(u32)${this.temp('u64', this.listFrom(null, opts.list, 0))}` : null, has = kind => sig.params.some(p => p.kind === kind);
    done(this.result(this.link.start(sig.f, {
      env: has('env') ? piece(C.ptr, `M(Env, (u32)${fv.code}, 4)`) : null, callee: has('self') ? this.arg(fv) : null, self: has('this') ? this.arg(thisv) : null, args: list, list: all, direct: u ? this.direct(u) : '0'
    }), u ? ANY : this.a.result(t)));
  };
  // the await right after a call of async functions, the only one who uses what they give
  B.awaited = function (i) {
    const u = i.uses.length === 1 && i.uses[0];
    return u?.op === 'await' && /^callm?$/.test(i.op) && !this.em.main && i.b.ins[i.b.ins.indexOf(i) + 1] === u && this.av(i).o.some(p => p.owner?.fn.async) && this.a.plainPromises() ? u : null;
  };
  // what tells whether an await can go on without waiting
  B.direct = function (u) {
    const { fn } = this.c;
    return fn.program || u.x === 'top' ? '&porf_always' : fn.generator ? '&porf_never' : 'direct';
  };
  // as: whether the await has its value, aw: else what it waits for
  B.waitFor = function (v) {
    this.line(`${this.variableOf('i32', 'as')} = 0; ${this.variableOf('u64', 'aw')} = ${this.builtin('__Porffor_promise_awaitValue', [ v ]).code};`);
  };
  B.runs = function (i, t, args, done) {
    const { sig } = t, { av } = t.ret, u = this.awaited(i), out = sig.ret && this.temp(written(sig.f.retType), sig.wide ? 'JV_UNDEFINED' : '0');
    const ok = this.temp('i32', `\x01T${sig.f.index}\x01(${[ ...out ? [ '&' + out ] : [], ...args ].join(', ')})`);
    const v = out ? { av, rep: sig.ret, code: sig.wide ? `${packer(av)}(${out})` : out } : isBot(av) ? null : { av, rep: valueRep(av), code: this.em.literal(av, valueRep(av)) };
    const box = v && this.em.conv(v, 'box'), failed = 'porf_promise_of_error(porf_exception)', promise = v ? `${ok} ? porf_promise_of(porf_unpack(${box})) : ${failed}` : failed;
    sig.f.tried = true;
    this.link.types.add(TYPES.promise);
    if (!u) return done(this.result(piece(C.jsval, `(${promise})`), this.a.result(t)));
    const as = this.variableOf('i32', 'as'), aw = this.variableOf('u64', 'aw'), goes = this.goesOn(u);
    if (!v || !this.a.thenless(av)) return this.line(`${as} = 0; ${aw} = porf_pack(${promise});`);
    this.line(`${as} = ${goes ? `${ok} && ${goes}` : '0'};`);
    if (goes) {
      this.line(`if (LIKELY(${as})) {`);
      this.assign(u, v);
      this.line('} else');
    }
    this.line(`${aw} = ${ok} ? ${box} : porf_pack(${failed});`);
  };
  B.goesOn = function (u) {
    return this.c.fn.generator ? null : `porf_goes_on(${this.direct(u)})`;
  };
  // a generator made for the loop right after it lives in variables here: null, or how it is stepped
  B.placed = function (i) {
    if (this.em.main || (/^call/.test(i.op) ? i.uses.length !== 1 : !goesOver(i))) return null;
    let p = this.places?.get(i);
    // both versions of a function have the same ones
    if (p === undefined) (this.places ??= new Map()).set(i, p = this.slow ? this.slow.placed(i) : this.place(i));
    return p;
  };
  B.place = function (i) {
    if (this.findsAll(i)) return this.findingAt(i);
    const made = !/^call/.test(i.op), u = made ? i : i.uses[0], from = made && goesOver(i);
    if (made && this.mixed(i)) return null;
    const to = made && !isBot(this.av(from)) ? this.a.opens(this.v, i, this.av(from)) : null, av = made ? to?.av : this.av(i), g = av && av.o[0];
    if (!av || !made && (u.b !== i.b || goesOver(u) !== i && !this.a.takesAll(this.v, u))) return null;
    if (av.f || av.o.length !== 1 || !g.sent || g.leaked || g.loose) return null;
    // others can return one made before
    const makes = f => !(f.f & ~NIL) && f.o.every(x => x.kind === 'func' && x.fn.generator), o = made ? withFlags(this.av(from), 0, to.own) : this.av(i.a[0]);
    if (made || i.op === 'callm' ? o.f & O || !this.a.methods(this.v, o, made ? this.a.ITERATOR : i.x.key).every(([ , f ]) => makes(f)) : !makes(o)) return null;
    const { c } = this, later = this.neededLater(), early = !made && later.has(i), whole = u.op === 'yieldstar' && !early, lasts = whole || early || later.has(u);
    // what next() gets is for the innermost one
    if (u.op === 'yieldstar' && !c.steps && (c.fn.async || this.a.result(c).o.some(x => x.sent.av.f & ~U || x.sent.av.o.length))) return null;
    const steps = this.em.stepper(g.owner);
    if (!steps) return null;
    // its state is part of this one's, unless this one's is part of it
    const inside = lasts && !!c.steps && steps.order < (c.order ?? Infinity) && steps.states < MOST;
    const type = `struct S${steps.id}`, name = `${inside ? 'tF->' : ''}${whole ? inside ? 'gi.' : 'go.' : ''}G${i.id}`;
    const read = (s, n, rep) => ({ av: s.av, rep, code: isBot(s.av) ? '0' : this.layout.isConst(s.av) ? this.em.literal(s.av, rep) : `${name}.${n}` });
    return {
      steps, name, type, whole, inside, kept: lasts && c.steps && !inside && (whole ? 'gk' : `gk${i.id}`), get step() { return `${steps.sig.call}(&${name})`; },
      value: read(g.gives, 'value', valueRep(g.gives.av, !!g.gives.nz)), result: read(steps.ret, 'ret', argRep(steps.ret.av, !!steps.ret.nz))
    };
  };
  B.begins = function ({ steps, name, type, whole, inside, kept, step }, list) {
    if (!inside && !whole) this.variableOf(type, name);
    this.line(`${list.map((x, n) => `${name}.${steps.sig.params[n].code} = ${x}; `).join('')}${name}.at = 0;${kept ? ` ${this.variableOf('u32', kept)} = 0;` : ''}`);
    if (bindsFirst(steps.fn)) this.line(`(void)${step};`);
  };
  // the values used after something else ran
  B.neededLater = function () {
    return this.laters ??= new Set(this.c.ssa.instrs.filter(x => /^(genstart|yield|yieldstar|await)$/.test(x.op) && this.v.reach[x.b.id]).flatMap(x => this.liveAt(x, true)));
  };
  // those needed after i
  B.goingOn = function (i) {
    return [ ...i.op === 'yieldstar' ? [ i ] : [], ...this.liveAt(i, true) ].map(x => /^call/.test(x.op) ? this.placed(x) : x === i || x.op === 'rt' && x.x.name === 'getiter' ? this.placed(x.a[0]) ?? this.placed(x) : null).filter(Boolean);
  };
  // only one of what yield* goes over is there at a time
  B.unionOf = function (inside) {
    const l = [ ...this.places ?? [] ].filter(([ , p ]) => p?.whole && p.inside === inside);
    return l.length ? `union { ${l.map(([ i, p ]) => `${p.type} G${i.id};`).join(' ')} }` : null;
  };
  B.pause = function (i) {
    const k = (this.points ??= []).length + 1, keep = this.keepAt(i), live = this.liveAt(i, true);
    for (const x of live) {
      if (x.op === 'rt' && x.x.name === 'getiter' && !this.placed(x.a[0]) && !this.placed(x)) for (const [ n, t ] of this.moreVars ?? []) if (/^i[a-z](\d+)/.exec(n)?.[1] === String(x.id)) keep.push([ n, t ]);
    }
    for (const x of this.grownOf(live)) if (this.measured(x)) keep.push([ `g${x.id}`, 'u64' ]);
    for (const x of this.keyVars(live)) if (this.moreVars?.has(x)) keep.push([ x, 'u32' ]);
    const apart = this.goingOn(i).filter(p => p.kept);
    for (const { name, kept } of apart) {
      this.line(`${kept} = ${this.em.keepFrame()}(${kept}, &${name}, sizeof(${name}));`);
      keep.push([ kept, 'u32' ]);
    }
    this.points.push({ k, keep });
    this.line(`${keep.map(([ n ]) => `tF->${n} = ${n}; `).join('')}tF->at = ${k}; return 0;`);
    this.line(`Lr${k}:; ${keep.map(([ n ]) => `${n} = tF->${n};`).join(' ')}${apart.map(({ name, type, kept }) => ` ${name} = *(const ${type}*)(MEM + ${kept});`).join('')}`);
  };
  B.stepping = function () {
    const { points, c } = this, { gives } = c.steps, members = new Map([ [ 'at', 'i32' ] ]);
    if (!isBot(gives.av) && !this.layout.isConst(gives.av)) members.set('value', CTYPE[valueRep(gives.av, !!gives.nz)]);
    if (c.sig.ret) members.set('ret', CTYPE[c.sig.ret]);
    for (const p of c.sig.params) members.set(p.code, written(p.type));
    for (const p of points) for (const [ n, t ] of p.keep) members.set(n, t);
    for (const [ i, p ] of this.places ?? []) if (p?.inside && !p.whole) members.set(`G${i.id}`, p.type);
    const inner = this.unionOf(true), outer = this.unionOf(false);
    if (inner) members.set('gi', inner);
    if (outer) this.variableOf(outer, 'go');
    this.em.extra.push({ text: `struct S${c.id} { ${[ ...members ].map(([ n, t ]) => `${t} ${n};`).join(' ')} };` });
    return `struct S${c.id} *const tF = tat; ${c.sig.params.map(p => `const ${written(p.type)} ${p.code} = tF->${p.code}; `).join('')}\nswitch (tF->at) { case 0: goto Lb0; ${points.map(p => `case ${p.k}: goto Lr${p.k}; `).join('')}case -1: return 1; default: __builtin_unreachable(); }`;
  };
  B.keepAt = function (i) {
    const vars = [];
    for (const x of this.liveAt(i, true)) {
      const env = this.rep(x) === 'env';
      if (env && (x.op === 'env' || !this.layout.dynamic(this.av(x)))) continue;
      if (!env && !CTYPE[this.rep(x)]) continue;
      vars.push([ 'v' + x.id, env ? 'u32' : this.ctype(x) ]);
      const spare = this.spareOf(x);
      if (spare) vars.push([ spare, 'u64' ]);
    }
    return vars;
  };
  B.leave = function (i, code, { awaiting = false, delegate = 0 } = {}) {
    const k = (this.points ??= []).length + 1, inner = this.goingOn(i);
    this.points.push({ k, tries: this.triesAt(i), keep: this.keepAt(i), inner });
    const outer = this.triesAt(i)[0];
    this.line(`porf_fr->channel = porf_unpack(${code});${awaiting ? ' porf_fr->awaiting = 1;' : ''} porf_fr->resume = ${k};${outer === undefined ? '' : ` porf_try_depth = tf${outer};`}${inner.map(({ name }) => ` tF->${name} = ${name};`).join('')} goto L_save;`);
    this.line(`Lr${k}:;`);
    const t = this.variableOf('jsval', 'got');
    this.line(`${t} = porf_coro_received(porf_fr, ${delegate});`);
    return `porf_pack(${t})`;
  };
  // outermost first
  B.triesAt = function (i) { return tries(this.c.ssa).get(i).map(x => x.n); };
  B.retry = inside => inside.map(n => `tf${n} = porf_try_depth++; if (porf_try_save(porf_try_ensure()[tf${n}])) goto Lh${n};`).join(' ');
  B.suspend = function (i) {
    const done = r => this.assign(i, r), { fn, steps } = this.c, from = i.op === 'yieldstar' && (this.placed(i.a[0]) ?? this.placed(i));
    const give = v => {
      if (!steps) return this.leave(i, this.em.conv(v, 'box'));
      const { gives } = steps, rep = valueRep(gives.av, !!gives.nz);
      if (!isBot(gives.av) && !this.layout.isConst(gives.av)) this.line(`tF->value = ${this.em.conv(v, rep, gives.av)};`);
      this.pause(i);
    };
    if (from) {
      if (from === this.placed(i)) this.open(i, this.val(i.a[0]));
      this.line(`Ly${i.id}:;`);
      this.line(`if (!${from.step}) {`);
      give(from.value);
      this.line(`goto Ly${i.id};`);
      this.line('}');
      return isBot(from.result.av) ? this.line('__builtin_unreachable();') : done(from.result);
    }
    if (steps) {
      if (i.op === 'genstart') { if (bindsFirst(fn)) this.pause(i); return; }
      give(this.val(i.a[0]));
      return done(this.em.constV(undefined));
    }
    switch (i.op) {
      case 'await': {
        const early = this.awaited(i.a[0]) === i, aw = this.variableOf('u64', 'aw'), v = early ? any(aw) : this.val(i.a[0]), goes = this.goesOn(i);
        const wait = x => any(this.leave(i, x, { awaiting: true }), this.full(i));
        if (early) this.line('if (!as) {');
        if (i.x === 'top' || fn.program) done(this.builtin('__Porffor_promise_awaitSync', [ v ], this.full(i)));
          else if (!(v.av.f & O) && !v.av.o.length) {
            if (goes) {
              done(v);
              this.line(`if (!${goes}) {`);
            }
            done(wait(this.em.conv(v, 'box')));
            if (goes) this.line('}');
          } else {
            if (!early) this.line(`${aw} = ${this.builtin('__Porffor_promise_awaitValue', [ v ]).code};`);
            if (goes) this.line(`if (!${goes} || !porf_promise_ready(&${aw})) {`);
            this.line(`${aw} = ${wait(aw).code};`);
            if (goes) this.line('}');
            done(any(aw, this.full(i)));
          }
        if (early) this.line('}');
        return;
      }
      case 'yield': {
        const each = i.x === 'each', got = this.leave(i, this.em.conv(this.val(i.a[0]), 'box'), { delegate: +each });
        if (!each) return done(any(got));
        // nothing there has a method for what throw() and return() are given
        this.line(`if (UNLIKELY(porf_yield_mode())) { if (porf_yield_mode() == 2) { porf_fr->result = porf_unpack(${got}); porf_throw(PORF_CORO_RETURN); } ${this.throwText('TypeError', 'Iterator does not have a throw method')} }`);
        return done(this.em.constV(undefined));
      }
      case 'genstart': {
        if (!bindsFirst(fn)) return;
        this.leave(i, 'JV_UNDEFINED_BITS');
        return;
      }
      case 'yieldstar': {
        const id = i.id, rec = this.variableOf('u64', `yr${id}`), received = this.variableOf('u64', `yv${id}`), mode = this.variableOf('int', `ym${id}`), value = this.variableOf('u64', `yo${id}`);
        const from = fn.async ? this.val(i.a[0]) : this.open(i, this.val(i.a[0])), start = how => this.line(`${rec} = ${this.builtin('__Porffor_iterator_' + how, [ from ]).code};`);
        if (from.opened && from.opened !== '1') {
          this.line(`if (${from.opened}) {`);
          start('direct');
          this.line('} else {');
          start('get');
          this.line('}');
        } else start(fn.async ? 'getAsync' : from.opened ? 'direct' : 'get');
        this.line(`${received} = JV_UNDEFINED_BITS; ${mode} = 0;`);
        this.line(`Ly${id}:;`);
        const md = piece(C.i32, mode);
        if (fn.async) {
          const r = this.builtin('__Porffor_iterator_call', [ any(rec), any(received), md ]);
          const p = this.builtin('__Porffor_promise_awaitValue', [ r ]);
          const got = this.leave(i, p.code, { awaiting: true });
          this.line(`${value} = ${this.builtin('__Porffor_iterator_complete', [ any(rec), any(got) ]).code};`);
          this.line(`if (arr_bits((u32)${rec}, 3) != BD(2.0)) {`);
          const q = this.builtin('__Porffor_iterator_awaitValue', [ any(rec), any(value), md ]);
          this.line(`${value} = ${this.leave(i, q.code, { awaiting: true })};`);
          this.line('}');
        } else this.line(`${value} = ${this.builtin('__Porffor_iterator_resume', [ any(rec), any(received), md ]).code};`);
        this.line(`if (${recordDone({ of: rec })}) {`);
        this.line(`if (${mode} == 2) { porf_fr->result = porf_unpack(${value}); porf_throw(PORF_CORO_RETURN); }`);
        this.line(`goto Lz${id};`);
        this.line('}');
        this.line(`${received} = ${this.leave(i, value, { delegate: 1 })}; ${mode} = porf_yield_mode();`);
        this.line(`goto Ly${id};`);
        this.line(`Lz${id}:;`);
        return done(any(value));
      }
    }
  };
  B.coroutine = function () {
    const { points } = this, vars = new Map();
    for (const p of points) for (const [ n, t ] of p.keep) vars.set(n, t);
    for (const [ n, t ] of this.moreVars ?? []) if (!/^(got|aw|as|(mi|kn)\d+)$/.test(n) && !t.startsWith('struct')) vars.set(n, t);
    const outer = this.unionOf(false), inner = new Map(points.flatMap(p => p.inner).filter(p => !p.whole).map(p => [ p.name, p.type ]));
    if (outer) this.variableOf(outer, 'go');
    for (const [ n, rep ] of this.inMemory()) vars.set(n, CTYPE[rep]);
    for (const b of this.tried.rooms) vars.set(`m${b.id}_r`, 'u64');
    for (const [ i ] of this.c.appends ?? []) if (this.grown(i)) vars.set(`g${i.id}`, 'u64');
    for (const p of this.c.sig.params) vars.set(p.code, 'jsval');
    // one word each the collector looks through
    const list = [ ...vars ].map(([ n, t ], at) => {
      if (t === 'jsval' && this.c.sig.params.some(p => p.code === n && p.type === C.ptr)) t = 'u32';
      return { n, t, at };
    }), words = list.length;
    this.f.hasAwait = true;
    this.f.coroFrame = `${Math.max(words, 1) * 8}u`;
    let start = '(const u64*)porf_coro_frame(porf_fr)', head = '';
    if (outer || inner.size) {
      const type = `struct F${this.c.id}`;
      this.em.extra.push({ text: `${type} { ${outer ? outer + ' go; ' : ''}${[ ...inner ].map(([ n, t ]) => `${t} ${n}; `).join('')}u64 rest[${Math.max(words, 1)}]; };` });
      this.f.coroFrame = `sizeof(${type})`;
      start = 'tF->rest';
      head = `${type} *const tF = (${type}*)porf_coro_frame(porf_fr);\n`;
    }
    const put = ({ n, t, at }) => t === 'jsval' ? `*(jsval*)(_f + ${at}) = ${n};` : `_f[${at}] = ${t === 'double' ? `BD(${n})` : t === 'u64' || t === 'i64' ? `(u64)${n}` : `(u64)(u32)${n}`};`;
    const get = ({ n, t, at }) => `${n} = ${t === 'jsval' ? `*(const jsval*)(_f + ${at})` : t === 'double' ? `DB(_f[${at}])` : `(${t})_f[${at}]`};`;
    let s = `${this.c.fn.async && !this.c.fn.generator ? 'const u8 *const direct = porf_direct; porf_direct = &porf_never;\n' : ''}${head}if (porf_fr->resume) {\nconst u64 *_f = ${start};\n${list.map(get).join(' ')}\nswitch (porf_fr->resume) {\n`;
    for (const p of points) s += `case ${p.k}: ${p.inner.map(({ name }) => `${name} = tF->${name}; `).join('')}${this.retry(p.tries)} goto Lr${p.k};\n`;
    s += '}\n}\ngoto Lb0;';
    this.line('L_save:;');
    this.line(`{ u64 *_f = ${start.replace('const ', '')}; ${list.map(put).join(' ')} }`);
    this.line('porf_coro_touch(porf_fr); return JV_UNDEFINED;');
    return s;
  };

  return {
    // the version of a generator that runs in the variables of what goes over it, null when it can not
    stepper(t) {
      if (t.stepper !== undefined) return t.stepper;
      if (this.walk) return this.canStep(t);
      const { only } = this.a, { done } = this.walk = { of: new Map(), done: [] };
      this.a.only = null;
      try { this.canStep(t); } finally { this.walk = null; }
      for (const [ t, b ] of done) this.signature(t.stepper = b.c);
      // the states in others come first, also of those found while writing
      const first = !this.steppers;
      (this.steppers ??= []).push(...done);
      if (first) {
        for (const [ , b ] of this.steppers) b.write(b.c.sig.f);
        this.steppers = null;
      }
      this.a.only = only;
      return t.stepper;
    },
    // of those that get to each other all can or none
    canStep(t) {
      const { of, done } = this.walk, { fn } = t, [ g ] = this.a.result(t).o, n = done.length;
      if (of.has(t)) return of.get(t);
      if (t.generic || fn.async || fn.hasTry || !g?.sent || g.leaked || g.loose) return t.stepper = null;
      const c = Object.assign(Object.create(Object.getPrototypeOf(t)), t, { steps: g, sig: null });
      of.set(t, c);
      const b = new B.constructor(this, c, c, null);
      const can = c.ssa.instrs.every(i => !c.reach[i.b.id] || i.op !== 'yield' && i.op !== 'yieldstar' || (i.op === 'yield' || b.placed(i.a[0]) || b.placed(i)) && b.liveAt(i, true).every(x => {
        if (/^call/.test(x.op)) b.placed(x);
        if (x.op !== 'rt' || x.x.name !== 'getiter') return true;
        // others have to be closed
        const { k } = b.iterInfo(x);
        return !k || !k.other;
      }));
      if (can) {
        const states = whole => [ ...b.places?.values() ?? [] ].filter(p => p?.inside && p.whole === whole).map(p => p.steps.states);
        c.states = 1 + Math.max(0, ...states(true)) + states(false).reduce((x, y) => x + y, 0);
        c.order = ++this.stepped;
        done.push([ t, b ]);
        return c;
      }
      for (const [ x ] of [ [ t ], ...done.splice(n) ]) of.delete(x);
      return t.stepper = null;
    },
    // the state of one that can't be part of its caller's, while neither runs
    keepFrame() {
      if (!this.frames) this.extra.push({ text: `static NOINLINE u32 keep_frame(u32 at, const void *from, u32 size) {
  if (at) porf_gc_card_fast(at);
    else {
      at = porf_alloc(size, 0);
#if PORF_GC_ENABLED
      porf_gc_set_kind((i32)at, PORF_GC_KIND_FRAME);
#endif
    }
  memcpy(MEM + at, from, size);
  return at;
}` });
      this.frames = true;
      return 'keep_frame';
    },
    iterOpen() {
      return this.helper('#iter_open', [ { name: '#v', type: C.u64 } ], C.u64, b => {
        if (this.link.ownArrayIterator()) this.link.include('__Porffor_array_iteratorPatched');
        b.line(`const u64 r = ${b.builtin('__Porffor_iterator_get', [ any('tv') ]).code}; porf_iter_link(porf_unpack(r)); return r;`);
      });
    },
    iterDirect() {
      return this.helper('#iter_direct', [ { name: '#v', type: C.u64 } ], C.u64, b => b.line(`const u64 r = ${b.builtin('__Porffor_iterator_direct', [ any('tv') ]).code}; porf_iter_link(porf_unpack(r)); return r;`));
    },
    // an element that is not there can be in the array's object or its prototypes
    iterHole() {
      return this.helper('#iter_hole', [ { name: '#v', type: C.u64 }, { name: '#k', type: C.i32 } ], C.u64, b => b.line(`return ${b.builtin('__Porffor_array_undefinedGet', [ any('tv'), { av: LENGTH, rep: 'i32', code: 'tk' } ]).code};`));
    },
    // whether one with properties of its own or of a class has no iterator among them
    ownWalks() {
      return this.helper('#own_walks', [ { name: '#v', type: C.u64 } ], C.i32, b => {
        const own = { av: LENGTH, rep: 'i32', code: '*(const i32*)(MEM + (u32)tv + 12)' }, type = { av: LENGTH, rep: 'i32', code: '((tv >> 43) & 255)' };
        b.line(`return !${this.conv(b.builtin('__Porffor_iterator_hasOwn', [ own, type, { av: LENGTH, rep: 'i32', code: '0' } ]), 'i32')};`);
      });
    },
    // for loops that may meet maps or sets
    walksTables() {
      const em = this.main ?? this;
      if (!em.walking) for (const x of [ 'map', 'set' ]) this.link.whenFlag('hasType.' + x, () => this.link.include('__Porffor_iterator_plain'));
      em.walking = true;
    },
    // for loops over what keys(), values() or entries() of something unknown gives
    walksLists() {
      const em = this.main ?? this;
      this.walksTables();
      em.asking = true;
      this.link.include('__Porffor_iterator_plain');
    },
    tableForward() {
      this.link.include('__Porffor_hashtableForward');
      return 'porf_table_forward';
    },
    // for one without its own or whose buffer is gone
    viewLength() {
      return this.helper('#view_length', [ { name: '#v', type: C.u64 } ], C.i32, b => {
        const n = b.temp('i32', this.conv(b.builtin('__Porffor_typedArray_lengthOrOOB', [ any('tv') ]), 'i32'));
        b.line(`if (${n} < 0) ${b.throwText('TypeError', 'Typed array is detached or out of bounds')}`);
        b.line(`return ${n};`);
      });
    },
    iterNext() {
      return this.helper('#iter_next', [ { name: '#r', type: C.u64 } ], C.u64, b => b.line(`return ${b.builtin('__Porffor_iterator_step', [ any('tr') ]).code};`));
    },
    iterShut() {
      return this.helper('#iter_shut', [ { name: '#r', type: C.u64 } ], C.none, b => {
        b.line('porf_iter_unlink();');
        b.builtinVoid('__Porffor_iterator_close', [ any('tr') ]);
      });
    }
  };
};
