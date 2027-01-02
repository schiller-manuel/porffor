// whole-program type analysis: runs all reachable code on abstract values until nothing changes
// loose: any code may do anything with it, so it keeps the general format
import { HObj, HOLE, FLAGS, Moment } from './interp.js';
import build, { TDZ as UNSET, fits, reaching, tries } from './build.js';
import * as V from './value.js';
import { AV, BOT, U, N, T, F, S, I, D, NAN, NZ, ARGS, O, BIG, SYM, TDZ, BOOL, NUM, NIL, ANY, OBJECT, PRIMITIVE, UNDEF, NULL, STRING, BOOLEAN, LENGTH, TIME, join, objOf, constAV, constOf, isBot, isPrivate, isSymbolName, symbolName } from './value.js';
import { nativeCall, generalCall, takesPart, SPREADS, PRINTS } from './natives.js';
import { constructs, covers, goes, overTable, lasts, looks, instance, binds, binder } from './inline.js';
import { OTHERS, methodOfAny, fails, pairs, iterator, quiet, converts, given, taken } from './effects.js';
import { gives, resultOf } from './returns.js';
import { settled, later, startOf, checkPairs } from './proxies.js';
import { Secrets, keyOf as secretKey } from './secrets.js';
import { ANOTHER, ENUMERATED, ERRORS, kindOf } from '../library/names.js';
import { TYPES } from '../types.js';
import { canMatch } from '../emit/regex.js';
import { SHARED, mentions, holdsIterator, strings } from '../syntax/scope.js';
import { MEMBERS } from '../library/names.js';
import './groups.js';
import { known as knownAs, found } from '../emit/intrinsics.js';
import { answers, outcomes, passing, told } from './tests.js';
import { reread } from './rereads.js';

let nextSlot = 0, nextSite = 0;
const EMPTY = [];
// where calls have the list they spread, the arguments before it come after it
const LISTS = { callspread: 2, newspread: 1, superspread: 2 };
const CODE = new WeakMap(); // of functions, for every analysis of a program
const NONE = new Set();
const maker = f => f.single ?? f.fn;
const addReader = (slot, n) => {
  if (slot.readers === NONE) slot.readers = new Set(); else if (slot.readers.has(n)) return;
  slot.readers.add(n);
};
const takeWriters = (slot, from) => {
  if (!from.writers) return;
  slot.writers ??= new Set();
  for (const n of from.writers) slot.writers.add(n);
};
// where values flow through in memory
let slots = null;
export class Slot {
  constructor(name) {
    this.id = nextSlot++;
    this.name = name;
    this.av = BOT;
    this.readers = NONE;
    this.grows = 0;
    this.written = false; // at runtime
    this.loose = false; // part of something general
    this.leaked = false; // and seen by unknown code
    this.keep = false; // which cannot change it
    this.deep = this.open = false; // what is in it is general too, and what is in that
    // all are set here so objects have one shape
    this.given = this.nz = false;
    this.told = true; // see tellUndefined
    this.place = false; // what is read from it is what was written, see secrets.js
    this.writers = this.env = this.binding = this.group = this.off = this.cls = this.of = this.part = undefined;
    if (new.target === Slot) slots?.push(this);
  }
}
export class Field extends Slot {
  constructor(name, cls) {
    super(name);
    this.cls = cls;
    this.exists = false; // some instance has it
    this.absent = false; // some instance may not (yet)
    this.e = true;
    this.accessor = false;
    this.getter = this.setter = null;
    this.runtime = this.ro = this.redefined = this.fixed = this.stored = this.late = this.shown = false;
    this.def = undefined;
    slots?.push(this);
  }
  // some instance can have it enumerable
  get listed() {
    const { deleted } = this.cls;
    return this.e !== false || this.shown || deleted !== undefined && (deleted.has(null) || deleted.has(this.name));
  }
}

// every function's prototype has one, nothing copies it
const implicit = f => f.name === 'constructor' && f.e === false;

// objects made by one constructor or at one place, or one static object
export class Cls {
  constructor(id, kind, proto, name) {
    this.id = id;
    this.kind = kind; // object, array, func, native, regexp, error, date
    this.proto = proto;
    this.name = name;
    this.fields = new Map();
    this.insts = []; // static objects in it
    this.met = 0; // see gather
    this.single = null; // the only object, for singletons
    this.least = 0; // elements each of its arrays has
    this.elem = null;
    this.at = null; // what each element can be, for small arrays never changed
    this.still = null; // who relies on what is in a static one
    this.changed = false;
    this.holed = false; // from a literal with holes
    this.anyName = false; // not only names that end in a number
    this.facts = V.ALL_FACTS; // about those names
    this.closed = false; // static ones that take no more properties
    this.anyText = false;
    this.extra = null; // written under names only known at runtime
    this.fn = null;
    this.env = null;
    this.native = null;
    this.alloc = false; // allocated at runtime
    this.loose = false; // of the general form
    this.leaked = false; // and unknown code has it
    this.realm = false; // part of the language
    this.protoSlot = null; // for prototypes only known at runtime
    this.owner = null; // the class or version it is only there for
    this.iter = null; // see iterating
    // all are set here so objects have one shape
    this.linked = this.symbols = this.listed = this.grouped = this.input = this.anything = this.symbolRead = this.anyKey = this.anySymbol = this.resized = this.shorter = this.rewritten = this.grows = this.stored = this.printed = this.ranked = this.opened = this.ctor = this.retired = this.match = this.finds = this.asked = this.accessors = this.whole = this.strung = this.late = this.moved = this.strayed = this.going = this.calling = this.nameRead = this.rewrites = this.unleashed = false;
    this.key = this.why = this.up = this.askers = this.cid = this.header = this.taken = this.size = this.keys = this.enumerated = this.digits = this.groups = this.names = this.deleted = this.marks = undefined;
    this.fieldsOf = this.instsSeen = this.instNames = this.numbered = this.anyAccess = this.added = this.lent = this.held = this.kept = this.over = this.some = this.wraps = undefined;
    this.how = this.direct = this.callers = this.callable = this.bound = this.heir = this.source = this.flags = this.type = this.ctx = this.site = this.by = this.crowd = this.gives = this.sent = this.ends = this.pairsAt = this.more = this.live = this.maker = this.value = this.reason = this.from = this.turned = this.given = undefined;
  }
}

export class EnvD {
  constructor(id, scope, parent, env) {
    this.id = id;
    this.scope = scope;
    this.parent = parent;
    this.env = env; // null for ones made at runtime
    this.vars = new Map();
    this.into = null; // the environment this one was merged into
    this.maker = null; // the version it is made by
    this.all = [ this ]; // it and the ones merged into it
    this.slots = this.size = this.cid = this.shared = undefined;
  }
}

const KINDS = { __proto__: null, array: 'Array', func: 'Function', native: 'Function', regexp: 'RegExp', error: 'Error' };
const ABOVE = new Set([ '__proto__', 'constructor', 'Iterator' ]), GET_PROTOTYPE = /^(Object|Reflect)\.getPrototypeOf$/;
const DEFINES = /^(Object\.(defineProperty|defineProperties|assign)|Reflect\.(defineProperty|set))$/;
// what can give objects other prototypes, also by giving the setter of __proto__
const MOVES = /^((Object|Reflect)\.(setPrototypeOf|set|getOwnPropertyDescriptors?)|Object\.prototype\.__lookupSetter__)$/;
export const LOOKS = /^(Object|Reflect)\.(create|getPrototypeOf|hasOwn|has|getOwnProperty\w*|ownKeys|keys|is\w*)$|^Object\.prototype\.[a-z]\w*$/;
export const COPIES = new Set([ 'refine', 'toprim', 'tdz' ]);
const numeric = x => x.op === 'const' ? typeof x.x === 'number' : x.op === 'bin' && /^([-*/%&|^]|\*\*|<<|>>>?)$/.test(x.x);
export const addsTo = i => {
  if (i.adds !== undefined) return i.adds;
  let x = i.a[2];
  if (x.op !== 'bin') return i.adds = false;
  let text = false;
  while (x.op === 'bin' && x.x === '+' || COPIES.has(x.op)) { if (x.op === 'bin') text ||= !numeric(x.a[1]); x = x.a[0]; }
  return i.adds = text && x.op === 'getelem' && x.a[0] === i.a[0] && x.a[1] === i.a[1];
};
export const added = i => {
  while (i.uses.length === 1) {
    const u = i.uses[0];
    if (u.op === 'setelem') return u.a[2] === i && addsTo(u);
    if (!COPIES.has(u.op) && !(u.op === 'bin' && u.x === '+' && u.a[0] === i)) return false;
    i = u;
  }
  return false;
};
// what a property says about the object it's read from doesn't ask whether there is one
export const tested = i => i.uses.some(u => u.op === 'refine' && (typeof u.x === 'string' || tested(u)) || u.op === 'br' || u.op === 'typeof' || (u.op === 'un' && u.x === '!') ||
  (u.op === 'bin' && u.x[1] === '=' && u.x !== '<=' && u.x !== '>='));

export const litOf = i => i.op === 'global' && !i.x.typeof && /^((Big)?(Int|Uint)\d+(Clamped)?|Float\d+)Array$/.test(i.x.name ?? i.x) ? 'global ' + (i.x.name ?? i.x) : i.op === 'const' && (i.x === null || typeof i.x !== 'object') ? `${typeof i.x} ${Object.is(i.x, -0) ? '-0' : i.x}` : null;

// what is made by a version for one callback
class Within {
  constructor(id, ctx) {
    this.id = id;
    this.ctx = ctx;
    this.site = this.by = undefined;
  }
}
export class Clone {
  constructor(id, cls, fn, ssa) {
    this.id = id;
    this.cls = cls;
    this.fn = fn;
    this.ssa = ssa;
    this.env = undefined;
    this.self = new Slot('self');
    this.newt = new Slot('new.target');
    this.rest = null; // arguments past the parameters
    this.merged = false;
    this.within = null; // see context
    this.home = null; // see homeOf
    this.thisv = new Slot('this');
    this.thisv.given = true;
    this.args = [];
    this.argc = null;
    this.ret = new Slot('ret');
    this.thrown = new Slot('thrown');
    this.caught = null; // what its try blocks throw
    this.callers = new Set(); // instructions that can call it
    this.rooted = false; // called by something else
    this.dropped = false; // others do what it did
    this.starts(ssa);
    this.mem = new Map(); // binding -> slot, for variables kept in memory
    // all are set here so objects have one shape
    this.sees = null; // see signedZeros
    this.told = this.asks = null; // see tellUndefined
    this.nz = this.fast = this.sig = this.custom = this.generic = this.slowFunc = this.sums = this.restCls = this.appends = this.general = this.checks = this.given = this.adds = undefined;
    this.locals = this.lents = this.lent = this.filled = this.whole = undefined; // see emit/local.js
    this.narrowed = this.kinds = this.suffix = undefined; // see emit/narrow.js
    this.unread = this.mute = undefined; // see emit/unread.js
    this.open = this.awake = this.argcs = this.large = this.often = this.adopts = this.eager = false;
    this.any = false; // whether it reads any number of arguments where its caller has them
    this.all = null; // what is in its arguments object
    this.secrets = null; // arguments that are symbols nobody else sees, by index
    this.sloppy = !fn.strict && fn.usesThis && !fn.arrow; // see givenThis
    this.wraps = this.sloppy && fn.wholeThis;
  }
  // nothing is known of what it does
  starts(ssa) {
    this.ssa = ssa;
    this.vals = new Array(ssa.instrs.length).fill(BOT);
    this.grows = new Uint16Array(ssa.instrs.length);
    this.reach = new Uint8Array(ssa.blocks.length);
    this.edges = new Uint8Array(ssa.edges); // by the first of a block and the predecessor's index
    this.nodes = new Array(ssa.instrs.length).fill(null);
    this.suspects = null; // see checkLayouts
  }
  // what the arguments object or the rest array has, when it isn't made. any number of them are one
  get list() { return this.any ? [ this.rest ?? this.all ] : this.args.slice(+(this.fn.rest ?? 0), this.argc); }
}

const LIBRARY = new Set([ 'cast', 'rawbin', 'rawlen', 'setrawlen', 'rawelem', 'anyelem', 'setrawelem', 'rawdyn', 'libget', 'libset', 'libcall', 'intrinsic', 'flag' ]);
export const isTyped = V.isTyped;
// what the language asks of any object, and of the kinds it has itself
const PROTOCOL = new Set([ 'toString', 'valueOf', 'toJSON', 'then', 'constructor', 'next', 'return', 'throw', 'get', 'set', 'message', 'name', 'stack' ]);
// of functions, others like Math aren't called
const STATICS = new Set(Object.values(MEMBERS).filter(x => x[1].startsWith('length name')).flat().flatMap(x => x.split(' ')));
const LANGUAGE = new Set([ ...Object.values(MEMBERS).flat().flatMap(x => x.split(' ')), ...PROTOCOL ]);
// what a call by an instruction that isn't one makes has its own place
const asCall = i => i.x?.node ? i : i.calls ??= { __proto__: i, x: { node: {} } };
const isFrom = i => i.op === 'callm' && i.x.key === 'from' && i.a.length === 2;
export const known = x => !x.leaked && !x.realm && (x.kind === 'object' || x.kind === 'array' || x.kind === 'func' || x.kind === 'regexp' || x.kind === 'error');
// the one function that is made like an object
export const callsNothing = x => x.native === 'Function.prototype';
// what tells one from the others at runtime
const groupOf = x => isTyped(x) ? 'typed' : x.kind === 'array' ? 'array' : x.kind === 'func' || x.kind === 'native' && !callsNothing(x) ? 'function' : 'object';
export const general = o => (o.f & O) !== 0 || o.o.some(x => !isTyped(x) && !x.realm);
// what a match has besides its elements
const OF_MATCH = [ 'index', 'input', 'groups', 'indices' ];
const receiver = x => x instanceof AV ? x : objOf(x, x.single);
// one of the language's own objects nothing was added to
const ordinary = (realm, o) => !o.props.size && o.proto === realm[o.type + 'Prototype'];

// what kind of thing arrays hold, roughly
const sortOf = av => av.o.length ? av.o.reduce((r, x) => { const k = x.ctor ? x.name : x.kind; return r === '' || k < r ? k : r; }, '') : av.f & S ? 'text' : av.f & NUM ? 'number' : '';
// the same for static objects of one shape that are in one place, like a list: they get one class
const MEETING = 4, TABLE = 16;
const poolsOf = (it, protos, made) => {
  const pools = new Map(), chains = new Map(), shapes = new Map(), work = new Set(), live = it.later?.objects;
  const kind = v => v instanceof HObj ? v.made ? `new ${v.proto?.id}` : v.kind : typeof v === 'string' ? '~text' : typeof v === 'number' || v instanceof Moment ? '~~number' : '~~~';
  const shape = v => {
    if (!(v instanceof HObj) || v.made || v.protoOf || !live.has(v) || protos.has(v)) return null;
    let k = shapes.get(v);
    if (k !== undefined) return k;
    k = null;
    if (v.kind === 'array') { if (!v.closed && !v.props.size && v.proto === it.realm.ArrayPrototype && !v.elems.includes(HOLE)) k = '[' + v.elems.reduce((r, x) => { const k = kind(x); return k < r ? k : r; }, '~~~'); }
      else if (v.kind === 'host' && v.data && ordinary(it.realm, v)) k = `<${v.type}`;
      else if (v.kind === 'object' && [ ...v.props.values() ].every(p => p.e && !p.get && !p.set && !!p.ro === (v.closed === 'freeze') && !!p.fixed === (v.closed === 'freeze' || v.closed === 'seal'))) k = `${v.closed ?? ''}${v.proto?.id}\0${[ ...v.props.keys() ].join('\0')}`;
    shapes.set(v, k);
    return k;
  };
  const unite = (into, l) => {
    let to = null;
    for (const o of l) { const p = into.get(o); if (p && !(to?.length > p.length)) to = p; }
    to ??= [];
    const n = to.length;
    for (const o of l) {
      const p = into.get(o);
      if (p === to) continue;
      work.delete(p);
      for (const x of p ?? [ o ]) { to.push(x); into.set(x, to); }
    }
    if (into === pools && to.length > n) work.add(to);
  };
  const place = l => {
    if (l.length < MEETING) return;
    const by = new Map();
    for (const o of new Set(l)) { const k = shape(o); if (k !== null) { const m = by.get(k); if (m) m.push(o); else by.set(k, [ o ]); } }
    // empty arrays can hold anything
    const none = by.get('[~~~'), some = none && [ ...by ].find(([ k ]) => k[0] === '[' && k !== '[~~~');
    if (some) { some[1].push(...none); by.delete('[~~~'); }
    for (const m of by.values()) if (m.length >= MEETING) unite(pools, m);
  };
  const inside = l => {
    if (l[0].kind === 'array') return place(l.flatMap(o => o.elems));
    if (l[0].kind === 'host') for (const n of [ 0, 1 ]) place(l.flatMap(o => [ ...o.data ].map(x => x[n])));
    for (const k of new Set(l.flatMap(o => [ ...o.props.keys() ]))) place(l.map(o => o.props.get(k)?.v));
  };
  if (!live) return pools;
  for (const o of it.allocated) if (live.has(o)) {
    if (o.kind === 'array' || o.data) inside([ o ]);
    const k = o.kind === 'object' ? shape(o) : null;
    if (k === null) continue;
    const l = [ ...o.props.values() ].map(p => p.v);
    if (l.length > TABLE) place(l);
    const next = l.flatMap(v => v instanceof HObj && v.kind === 'array' ? v.elems : [ v ]).filter(v => v !== o && shape(v) === k);
    if (next.length) unite(chains, [ o, ...next ]);
  }
  for (const l of new Set(chains.values())) if (l.length >= MEETING) unite(pools, l);
  for (const l of made) inside(l);
  for (const l of work) { work.delete(l); inside(l); }
  return pools;
};
// what is the same value, with more known of it
const passedOn = i => {
  const all = new Set([ i ]);
  for (let n = 0; n !== all.size;) {
    n = all.size;
    for (const x of all) for (const u of x.uses) if (u.op === 'phi' ? u.a.every(y => all.has(y)) : (u.op === 'refine' || u.op === 'tdz') && u.a[0] === x && !u.a.includes(x, 1)) all.add(u);
  }
  return all;
};
// uses of a list of arguments that need no object: length, an index, what a call spreads, going over it, slice.call(arguments, n)
const onlyRead = (i, all = passedOn(i)) => [ ...all ].every(i => i.uses.every(u => all.has(u) || (u.op === 'getprop' ? u.x === 'length' : u.op === 'getelem' ? u.a[1] !== i : u.op === 'rt' ? u.x.name === 'getiter' || u.x.name === 'pushall' && u.a[0] !== i :
  u.a.every((x, n) => x !== i || n === (u.op !== 'callm' ? LISTS[u.op] : u.x.key === 'apply' ? 2 : u.x.key === 'call' && (u.a.length < 3 || u.a.length < 4 && u.a[2].op === 'const' && u.a[2].x >= 0 && Number.isInteger(u.a[2].x)) ? 1 : -1)))));
// whether a value is the arguments object of the function it's in
export const isOwnList = i => {
  while (i.op === 'refine' || i.op === 'tdz') [ i ] = i.a;
  return i.op === 'arguments';
};
const SLICE = 'Array.prototype.slice';
// methods of texts that are there for texts among other values, see onText
const ON_TEXT = /^(at|char(At|CodeAt)|codePointAt|slice|substr(ing)?|trim(Start|End)?|to(Lower|Upper)Case|pad(Start|End)|repeat|(starts|ends)With|includes|(lastI|i)ndexOf|localeCompare|search|split|match|replace(All)?)$/, MAKES_LISTS = /^(split|match)$/;
// whether a call of the builtin copies the arguments of the function it's in, and from which on
export const slicesArgs = (name, thisv, args) => name === SLICE && thisv.f === ARGS ? args.length ? constOf(args[0]).v : 0 : null;
// the parameters a function calls, or a function in it can
const callsOf = ssa => {
  const out = [];
  if (ssa.instrs.length <= SMALL_CALLER) for (const i of ssa.instrs) if (i.op === 'param') {
    let x = [ i ], found = false;
    for (let k = 0; k < x.length && k < 8 && !found; k++) for (const u of x[k].uses) {
      if (u.op === 'call' && u.a[0] === x[k] || u.op === 'setvar' || u.op === 'makeenv') found = true; else if (u.op === 'refine') x.push(u);
    }
    if (found && !out.includes(+i.x)) out.push(+i.x);
  }
  return out;
};
// whether it runs as a coroutine: generators, and async functions that wait or that anybody can call
export const suspends = c => !!c.fn.generator || !!c.fn.async && (c.generic || c.ssa.ops.has('await') && c.ssa.instrs.some(i => i.op === 'await' && c.reach[i.b.id]));
const bare = x => { while (x.op === 'refine' || x.op === 'tdz') x = x.a[0]; return x; };
// what x was before x-- tells what it is now. Of fractions less, their last digits can get lost
const WEAKER = { '<': '<=', '>': '>=', '!<=': '!<', '!>=': '!>', '!==': null, '!=': null };
const after = (c, i) => {
  const how = i.x.slice(6), x = bare(i.a[0]);
  return x.steps && x.op === 'bin' && !(c.vals[x.a[0].id].f & D) || !(how in WEAKER) ? how : WEAKER[how];
};
// what gives the own names of an object
const LISTS_OWN = new Map([ [ 'keys', /^Object\.keys$/ ], [ 'ownKeys', /^Reflect\.ownKeys$/ ], [ 'getOwnPropertyNames', /^Object\.getOwnPropertyNames$/ ] ]);
// with these a buffer's bytes can be given to another one
const DETACHING = new Set([ 'transfer', 'transferToFixedLength', 'transferToImmutable', 'detachArrayBuffer' ]);
const ITERATING = new Set([ 'iterator' ]);
// what is made in a function keeps its place when that is built again
let builds = 0;
const keepSites = (was, now) => {
  const lists = new Map(), same = ({ op, x }) => {
    const key = x?.node ?? x?.name ?? x;
    let l = lists.get(op);
    if (!l) lists.set(op, l = new Map());
    if (!l.has(key)) l.set(key, []);
    return l.get(key);
  };
  for (let n = was.instrs.length - 1; n >= 0; n--) same(was.instrs[n]).push(was.instrs[n]);
  now.sites = new Map();
  for (const i of now.instrs) {
    const of = same(i).pop();
    now.sites.set(i, of ? was.sites?.get(of) ?? of.id : `${i.id}.${++builds}`);
    if (of?.node) i.node = of.node;
  }
};
// names that other values than texts have too
const NAMES_OTHERS = /^(-?\d|-?Infinity$|NaN$|undefined$|null$|true$|false$)/;
// the names a key was compared with and isn't
const otherThan = k => {
  const out = new Set();
  for (; k.op === 'refine'; k = k.a[0]) if ((k.x === '!==' || k.x === '!=') && k.a[1].op === 'const' && typeof k.a[1].x === 'string' && !NAMES_OTHERS.test(k.a[1].x)) out.add(k.a[1].x);
  return out;
};
// what an instruction iterates
export const goesOver = i => i.op === 'yieldstar' || i.op === 'rt' && i.x.name === 'getiter' ? i.a[0] : i.op === 'rt' && i.x.name === 'pushall' ? i.a[1] : null;
// what is the object of the function
const ownThis = (ssa, fn) => {
  if (ssa.own) return ssa.own;
  const own = ssa.own = new Set(), kept = new Set();
  for (const x of ssa.instrs) {
    if (x.op === 'this' || x.op === 'super' || x.op === 'superspread' || (x.op === 'refine' || x.op === 'tdz') && own.has(x.a[0]) || x.op === 'getvar' && (x.x === fn.thisBinding || kept.has(x.x))) own.add(x);
    else if (x.op === 'setvar' && x.x.writes < 2 && own.has(x.a[1])) kept.add(x.x);
  }
  return own;
};
// reads of what a new object only gets after them, as in this.on = this.on.bind(this), and where it does
const unsets = (ssa, fn) => {
  if (ssa.unsets) return ssa.unsets;
  const out = ssa.unsets = new Map();
  // a handler can come before what it handles
  if (!fn.constructs && fn.kind !== 'fields' || fn.hasTry || !ssa.ops.has('getprop')) return out;
  const own = ownThis(ssa, fn), sets = new Map();
  for (const x of ssa.instrs) if ((x.op === 'setprop' || x.op === 'defprop') && own.has(x.a[0])) { const l = sets.get(x.x); if (l) l.push(x); else sets.set(x.x, [ x ]); }
  if (sets.size) for (const x of ssa.instrs) if (x.op === 'getprop' && own.has(x.a[0]) && sets.get(x.x)?.every(y => y.id > x.id) && !ssa.blocks.some(b => b.id <= x.b.id && b.preds.some(p => p.id >= x.b.id))) out.set(x, sets.get(x.x));
  return out;
};
// the calls that give a function an object without fields
const CONSTRUCTS = /^(new|super)/;
const SMALL_CALLER = 150, CALLBACKS = 60;
// functions with a rest parameter up to COUNTED instructions get a version for each of COUNTS numbers of arguments
const COUNTED = 200, COUNTS = 4;
const MAX_VERSIONS = 64, MOST = 20000, CONTEXTS = 32, MANY = 24, URGENT = 34, MAX_TOLD = 8;
const superArgs = (c, i) => ({ args: i.a.slice(2).map(x => c.vals[x.id]), lits: i.a.slice(2).map(litOf) });
export class NoClone extends Error {}
// what numbers and strings ending in one can name
// in deleted: some of the numbered ones
export const NUMBERS = Symbol('numbers');
const NUMBERED_NAME = /(\d|NaN|Infinity)$|^(undefined|null|true|false)$/;

// names numbers can have
const isNumber = x => typeof x === 'string' && /^(-?(\d|Infinity$)|NaN$)/.test(x);
const named = key => key !== null && !/^\d|^__proto__$/.test(key);
// names these can have without the program giving them
const PLAIN = { __proto__: null, host: /^length$/, array: /^(length|index|input|groups|indices|raw)$/, func: /^(length|name|prototype|arguments|caller)$/ };
// primitives with an object for them
const WRAPPERS = { __proto__: null, String: STRING, Number: V.NUMBER, Boolean: BOOLEAN };
// what is own and enumerable of these is known
const LISTED = new Set([ 'object', 'func', 'array' ]);
// bound functions and promises can be given what has no meaning for them
const adorns = (x, key) => !!(x.bound || x.value) && !x.leaked && !isSymbolName(key) && !(x.bound ? /^(\d.*|name|length|prototype|caller|arguments|__proto__)$/ : /^(\d.*|then|catch|finally|constructor|toString|toLocaleString|valueOf|toJSON|__proto__)$/).test(key);
const isKnownPromise = x => x.kind === 'host' && !!x.value && !x.leaked;
// whatever happened to them they can't be called
const uncallable = x => x.kind === 'object' || x.kind === 'array' || x.kind === 'regexp' || x.kind === 'error' || x.kind === 'host' && !!(x.value || x.held);
// objects of the runtime have nothing of their own to list, given something they leak
const nothingOwn = x => !!(x.held || x.gives || x.value || x.bound) && !x.insts.some(o => o.props.size);
// whether listed says all it has
export const listable = x => known(x) ? LISTED.has(x.kind) : x.kind === 'native' ? x.realm : x.kind === 'host' && !x.leaked && nothingOwn(x);
export const WRAPPED = S | NUM | NZ | BOOL | BIG | SYM;
// what an expression of inline C gives, text after the variable
const IN_C = [ [ /^porf_(node_(str|cstr|utf16le|to_base64)|bstr_of|num_to_(str|radix|fixed|exponential|precision))\(|^porf_box\([^]*, PORF_NODE_(BYTE)?STRING\)$/, STRING ], [ /^porf_ada_take\(/, join(STRING, UNDEF) ], [ /^JV_UNDEFINED$/, UNDEF ] ];
// what these have besides fields is only known of themselves, not where they are a prototype
const elemented = (x, key) => !x.realm && (x.kind === 'array' || x.type in V.ELEMENTS || x.kind === 'func' && (key === 'name' || key === 'length'));
const madeInC = text => {
  const parts = [ '' ];
  let depth = 0;
  for (const [ t ] of text.replace(/^\s*=/, '').matchAll(/"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|[^]/g)) {
    if (!depth && t === ';') break;
    depth += /^[([{]$/.test(t) - /^[)\]}]$/.test(t);
    if (!depth && /^[?:]$/.test(t)) parts.push(''); else parts[parts.length - 1] += t;
  }
  // after conditions
  return parts.filter((_, n) => n % 2 || n === parts.length - 1).reduce((r, x) => join(r, IN_C.find(([ p ]) => p.test(x.trim()))?.[1] ?? ANY), BOT);
};
export const SOME = 'some';
const CHECKED = new Set([ 'delete', 'in', 'bin', 'getprop', 'callm', 'getelem', 'setelem', 'setprop', 'new', 'instanceof', 'toprim', 'call', 'object', 'array' ]);
export class Analysis {
  constructor(it, root, rest, split) {
    // all are set here so objects have one shape
    this.standIns = this.now = this.root_ = this.natives = this.joining = this.settling = this.uncaught = this.steps = this.frozen = this.quiet = this.only = this.assume = this.hidden = this.at = this.crowd = undefined;
    slots = [];
    this.inner = 0; // functions of the language called by others of it
    this.split = split; // constructors whose objects are told apart by where they are made
    this.contexts = new Map(); // how many places each has
    this.counts = new Map(); // see counted
    this.modes = new Map(); // functions with one version for all calls
    this.it = it;
    this.realm = it.realm;
    this.fixedSeen = 0; // properties found that can't be written
    this.root = root;
    this.targets = new Set(); // of proxies, only traps get to see them
    this.pairs = new Map(); // calls of new Proxy -> which target has which handler
    this.targetsShown = false; // the library reads them for util.inspect
    this.secrets = null; // only with proxies
    this.absent = new Set(); // fields earlier rounds found to be read before they are set
    this.unsets = new Map(); // reads only possible before that
    this.names = new Map(); // written to each name of loose objects
    this.lengths = new Slot('lengths'); // of arrays of the runtime
    this.lengths.av = LENGTH;
    this.wilds = new Map(); // given to the language's own objects: ? under names only known at runtime, .name, .1 numbered ones, . all; f before it for its functions
    this.wildSeen = new Slot('realm[?] seen'); // what runtime modules can see of those
    this.wildOn = new Set(); // objects those can be on
    this.adorned = new Set(); // functions of the language the program gave something
    this.overNatives = new Set(); // instructions that count on these
    this.strays = new Slot('strays'); // whether unknown objects get other prototypes
    this.parents = new Slot('parents'); // objects of the language unknown ones were made to inherit from
    this.strayKeys = new Slot('stray keys'); // whether some are set by names that can be __proto__
    this.strayed = it.strayed; // whether something else than an ordinary object got one, or was made with it
    this.strewn = new Slot('?[?]'); // given to unknown objects under names only known at runtime
    this.strewnSymbols = new Slot('?[symbol]');
    this.programSize = 0;
    this.converted = new Set(); // classes made primitives
    this.built = new Set(); // known texts that are on the heap
    this.cloned = 0; // instructions in all clones
    this.perFn = new Map();
    V.hooks.lost = list => { if (!this.frozen) for (const c of list) { if (c.realm && c.kind !== 'native') this.show(c); this.loosen(c); } };
    V.hooks.blurred = list => { if (!this.frozen) for (const c of list) if (c.kind === 'native') this.unleash(c); };
    V.hooks.room = (list, most) => this.room(list, most);
    this.nextId = 1;
    this.classes = [];
    this.byObj = new Map();
    this.byKey = new Map();
    this.envs = new Map();
    this.newEnvs = []; // without a layout yet
    this.clones = new Map();
    this.trials = new Map(); // see tests.js
    this.nextClone = 0;
    this.ssas = new Map();
    this.thrown = new Slot('thrown'); // by the runtime
    this.promises = new Slot('promises');
    this.rejecting = null; // where what is thrown goes when it rejects a promise
    this.idle = new Slot('idle'); // thrown by what runs while a program waits
    this.failing = new Set();
    this.work = [];
    this.loosened = [];
    this.loosening = false;
    this.ownLibrary = false;
    this.loosenings = 0; // how often a class became one of the general form
    this.exposed = [];
    this.slots = []; // once it is done, see release
    this.crowds = []; // objects to make one kind of
    this.grouped = 0;
    this.mergeAt = 0;
    this.empties = new Set(); // calls that give a new object without fields
    this.above = []; // indexes in what arrays inherit from
    this.beneath = []; // names of numbers in what primitives inherit from
    this.exposing = false;

    // names of properties unknown code can see, and the calls of unknown methods by name
    this.defined = new Set();
    this.texts = root.texts ??= strings(root.node);
    this.detaches = root.detaches ??= mentions(root.node, DETACHING);
    this.namesIterator = root.namesIterator ??= !root.library && (mentions(root.node, ITERATING) || holdsIterator(root.node));
    this.rest = rest;
    this.renewing = new Set(); // functions to build again, see renew
    this.unused = new Set(); // of the library, unless what was built again calls them
    this.renames = false; // functions are stored under names only known at runtime
    this.answered = false; // see answersAll
    this.reached = false; // see checkTouched
    this.withdrawn = []; // see withdraw
    this.walkers = new Set(); // instructions that count on untouched
    this.steered = false; // see checkGenerators
    this.instances = new Slot('instances'); // unknown functions are asked for theirs
    this.bland = false; // objects with a layout are in arrays the library makes text of, see bland in effects.js
    this.fnNames = new Slot('fn[name]'); // some function nothing is known of got another name or length
    this.methodUsers = new Map();
    this.overlays = new Map(); // see overlay
    this.fronts = new Map(); // see fronted
    for (const keys of it.touched.values()) for (const k of keys) this.defined.add(k);
    // static objects by how they were made
    this.own = new Set(it.allocated);
    this.protos = new Set();
    this.made = new Map();
    for (const o of it.allocated) {
      if (o.proto) this.protos.add(o.proto);
      if (o.kind === 'function') { const p = o.props.get('prototype')?.v; if (p instanceof HObj) this.protos.add(p); }
    }
    // what was only used while evaluating is in nothing's way
    this.live = it.later?.objects;
    if (V.hooks.proxies) this.secrets = new Secrets(this);
    V.hooks.mixed = this.secrets && (sym => this.secrets.reveal(sym));
    for (const o of it.allocated) {
      if (!o.made || o.closed || this.protos.has(o) || !this.live?.has(o)) continue;
      const l = this.made.get(o.proto);
      if (l) l.push(o); else this.made.set(o.proto, [ o ]);
    }
    this.pools = poolsOf(it, this.protos, [ ...this.made ].filter(([ proto ]) => !this.apart(proto)).map(x => x[1]));

    this.versions = new Map(); // constant arguments functions have versions for
    this.given_ = new Map(); // and the functions given to them
    this.givens = new Map(); // what is made for those versions, by their key
    this.implicit = new Slot('implicit');
    const known = this.realm.globals.get('Symbol').props;
    this.TO_PRIMITIVE = symbolName(known.get('toPrimitive').v);
    this.HAS_INSTANCE = symbolName(known.get('hasInstance').v);
    this.ITERATOR = symbolName(known.get('iterator').v);
    this.SPREADABLE = symbolName(known.get('isConcatSpreadable').v);
    this.TAG = symbolName(known.get('toStringTag').v);
    this.SPECIES = symbolName(known.get('species').v);
    this.lastIndexes = new Set();
    this.ObjectPrototype = this.clsOf(this.realm.ObjectPrototype);
    for (const o of [ this.realm.ArrayPrototype, this.realm.ObjectPrototype ]) for (const k of o.props.keys()) if (isNumber(k)) this.field(this.clsOf(o), k);
    this.global = this.clsOf(this.realm.global);
    this.watched = it.watched && this.clsOf(this.realm.global); // the global object, while the program's names are not on it
    this.main = this.newClone('main', null, root, this.ssaOf(root, rest));
    this.main.env = this.envOf(it.rootEnv);
    this.main.newt.av = UNDEF;
    this.write(this.main.thisv, root.module ? UNDEF : this.avOf(this.realm.global));
    // given to the language's own objects, by name
    this.given = new Map();
    for (const [ o, keys ] of it.touched) for (const k of keys) {
      const p = o.props.get(k), l = p ? [ p.v, p.get, p.set ].filter(x => x instanceof HObj).map(v => ({ o, v })) : [];
      if (l.length) this.given.set(k, [ ...this.given.get(k) ?? [], ...l ]);
    }
    this.asked = new Map();
    this.holding = new Set([ ...this.given.values() ].flat().map(x => x.o));
    this.elsewhere = new Set([ ...this.holding ].filter(x => x !== this.realm.global));
    for (const k of [ ...this.given.keys() ]) if (LANGUAGE.has(k) || isSymbolName(k)) this.giveOut(k, null, PROTOCOL.has(k) || isSymbolName(k) ? null : this.realm.global);
    for (const k of this.given.keys()) if (this.texts.has(k)) this.ask(k);
    this.enter(this.main);
  }

  newCls(kind, proto, name) {
    const c = new Cls(this.nextId++, kind, proto, name);
    this.classes.push(c);
    if (kind === 'array') { c.elem = new Slot(name + '[]'); c.extra = new Slot(name + '[?]'); c.elem.cls = c.extra.cls = c; }
    return c;
  }
  clsOf(o) {
    let c = this.byObj.get(o);
    if (c) return c;
    if (o.list) {
      const { type } = o, promise = type === 'Promise', plain = ordinary(this.realm, o);
      this.byObj.set(o, c = promise ? this.promiseCls() : this.host(type, plain ? type : `${type} ${o.id}`, plain));
      if (promise) { this.promised(c); this.write(c.value, this.avOf(o.list.value)); }
      if (plain) return c;
      c.insts.push(o);
      c.proto = o.proto && this.clsOf(o.proto);
      this.loosen(c);
      return c;
    }
    const pool = this.pools.get(o);
    if (o.kind === 'host') {
      c = this.collection(o, o.type);
      if (pool) c.insts = pool; else { c.single = o; c.insts.push(o); }
      for (const x of c.insts) this.byObj.set(x, c);
      for (const x of c.insts) for (const [ k, v ] of x.data) { this.write(c.held, this.avOf(k)); this.write(c.kept, this.avOf(v)); }
      if (!ordinary(this.realm, o)) {
        c.proto = o.proto && this.clsOf(o.proto);
        this.loosen(c);
      }
      return c;
    }
    if (o.made && !o.closed && o.proto && !this.protos.has(o)) {
      c = this.apart(o.proto) ? this.madeAs(o) : this.instanceOf(o.proto);
      this.byObj.set(o, c);
      if (!this.live?.has(o) && !c.insts.includes(o)) {
        c.insts.push(o);
        for (const k of o.props.keys()) if (c.fields.has(k)) this.begin(c.fields.get(k), o);
        this.loosen(c);
      }
      return c;
    }
    if (pool) {
      c = this.keyed('pool ' + pool[0].id, () => this.newCls(o.kind, o.proto && this.clsOf(o.proto), o.kind));
      c.insts = pool;
      c.closed = !!o.closed;
      for (const x of pool) this.byObj.set(x, c);
      if (c.elem) {
        c.least = pool.reduce((n, x) => Math.min(n, x.elems.length), Infinity);
        for (const x of pool) for (const y of x.elems) this.start(c.elem, this.avOf(y));
      }
      return c;
    }
    const kind = o.kind === 'function' ? o.native ? 'native' : 'func' : String(o.kind);
    c = this.newCls(kind, null, kind + (o.fn?.name ? '_' + o.fn.name : ''));
    this.byObj.set(o, c);
    c.single = o;
    c.realm = !this.own.has(o);
    c.insts.push(o);
    c.proto = o.proto ? this.clsOf(o.proto) : null;
    if (o.elems) c.least = o.elems.length;
    if (kind === 'error' || kind === 'regexp' && !canMatch(o.source, o.flags)) this.expose(c);
    if (kind === 'func') {
      c.fn = o.fn;
      c.env = this.envOf(o.env);
    } else if (kind === 'native') c.native = o.native;
      // only general arrays tell holes from undefined
      else if (kind === 'array' && o.elems.includes(HOLE) && (o.holed || o.elems.includes(undefined))) { c.holed = true; this.expose(c); for (const x of o.elems) this.write(c.elem, x === HOLE ? UNDEF : this.avOf(x)); }
      else if (kind === 'array') { c.elem.of = c; for (const x of o.elems) this.start(c.elem, x === HOLE ? UNDEF : this.avOf(x)); }
    if (this.ownLibrary && !c.realm && kind !== 'func') this.loosen(c);
    // the general form knows what can't be written, what nothing writes keeps its layout
    if (o.closed) if (kind === 'object') c.closed = true; else { this.expose(c); this.throws('TypeError'); }
    return c;
  }
  instanceOf(proto) {
    return this.keyed('new ' + proto.id, () => {
      const p = this.clsOf(proto);
      const c = this.newCls('object', p, proto.protoOf?.fn.name || 'object');
      c.key = 'new ' + proto.id;
      c.insts = this.apart(proto) ? [] : this.made.get(proto) ?? [];
      c.ctor = true;
      return c;
    });
  }
  apart(proto) { return this.split !== null && (this.split.has(proto.protoOf) || this.split.has(proto.protoOf?.fn)) && (this.made.get(proto)?.length ?? 0) <= CONTEXTS; }
  madeAs(o) {
    return this.keyed(`new ${o.proto.id} o${o.id}`, () => {
      const c = this.newCls('object', this.clsOf(o.proto), o.proto.protoOf.fn.name || 'object');
      c.insts = [ o ];
      c.ctor = true;
      c.site = `o${o.id}`;
      return c;
    });
  }
  // what a version makes belongs to the object it is there for
  context(c = this.now?.c ?? this.at) {
    if (!c) return null;
    if (c.within !== null) return c.within;
    return this.split !== null && c.custom && c.custom.site !== undefined ? c.custom : c.cls?.ctx ?? null;
  }
  within(c) { const x = this.context(c); return x === null ? '' : ' in ' + x.id; }
  keyed(key, make) {
    let c = this.byKey.get(key);
    if (!c) { this.byKey.set(key, c = make()); c.key = key; if (this.ownLibrary) this.loosen(c); }
    return c;
  }
  siteCls(kind, node, proto, name) {
    const c = this.keyed(`${kind} ${node._site ??= nextSite++} ${name ?? ''}${this.within()}`, () => this.newCls(kind, this.clsOf(proto), `${kind}_${name ?? node.start}`));
    c.alloc = true;
    return c;
  }
  // what Object.create makes there from objects of p, null when they can't have a layout
  heirAt(node, p) {
    if (p.kind !== 'object' || !isTyped(p)) return null;
    // one class can't inherit from itself
    for (let x = p; x; x = x.proto) if (x.heir === node) return null;
    const c = this.keyed(`object ${node._site ??= nextSite++} from ${p.id}${this.within()}`, () => this.newCls('object', p, `object_${node.start}`));
    c.alloc = true;
    c.keys ??= [];
    c.heir = node;
    return c;
  }
  site() { return nextSite++; }
  mix(c) {
    if (c.changed || this.frozen) return;
    c.changed = true;
    if (c.still) for (const r of c.still.readers) this.push(r);
    c.still = null;
    if (!c.at) return;
    for (const s of c.at) for (const r of s.readers) this.push(r);
    c.at = null;
  }
  // undefined, unless arrays inherit indexes
  gapOf() {
    let r = UNDEF;
    for (const f of this.above) { const v = this.read(f); r = join(r, f.accessor ? ANY : v); }
    return r;
  }
  // what primitives give for numbers that aren't theirs
  besides() {
    for (const f of this.beneath) this.escape(this.read(f));
    this.asking(this.clsOf(this.realm.ObjectPrototype));
    return this.inheritNumbers() ? ANY : UNDEF;
  }
  inheritNumbers() { return this.beneath.length > 0 || !!this.clsOf(this.realm.ObjectPrototype).anyName; }
  nth(x, k) {
    const n = constOf(k)?.v;
    if (typeof n !== 'number' || !Number.isInteger(n) || n < 0) return null;
    if (!x.at) {
      const elems = x.realm || x.changed || !x.elem.of ? null : x.single?.elems;
      if (!elems || n >= elems.length || elems[n] === HOLE) return null;
      if (!x.still) { x.still = new Slot(`${x.name} as it was`); x.still.part = x.elem; }
      this.read(x.still);
      return this.avOf(elems[n]);
    }
    if (n >= x.at.length) { this.read(x.at[0]); return this.gapOf(); }
    const v = this.read(x.at[n]);
    return v.f & U ? join(v, this.gapOf()) : v;
  }
  arrayAt(node, name) { return this.siteCls('array', node, this.realm.ArrayPrototype, name); }
  // an array of these, each with a slot of its own while all arrays made here have as many
  madeOf(cls, values) {
    cls.elem.of = cls;
    if (cls.at && cls.at.length !== values.length) this.mix(cls);
    if (!cls.changed) cls.at ??= values.map((_, n) => { const s = new Slot(`${cls.name}[${n}]`); s.part = cls.elem; return s; });
    values.forEach((v, n) => {
      this.write(cls.elem, v, true);
      if (cls.at) this.write(cls.at[n], v);
    });
    return objOf(cls);
  }
  pairAt(node, ...values) { return this.madeOf(this.arrayAt(node, 'pair'), values); }
  errorCls(name, node = null) {
    const c = this.keyed(`error ${name} ${node === null ? '' : node._site ??= nextSite++}`, () => {
      const c = this.newCls('error', this.clsOf(this.realm[name + 'Prototype']), name);
      for (const x of [ 'message', 'stack' ]) {
        const f = new Field(x, c);
        f.exists = true;
        f.e = false;
        f.av = STRING;
        c.fields.set(x, f);
      }
      return c;
    });
    c.alloc = true;
    this.expose(c);
    return c;
  }

  // objects of the runtime, loose but known
  host(name, key = name, loose = true) {
    const c = this.keyed('host ' + key, () => {
      const c = this.newCls('host', this.clsOf(this.realm[name + 'Prototype']), name);
      c.type = name;
      return c;
    });
    c.alloc = true;
    if (loose) this.loosen(c);
    return c;
  }

  // a runtime object whose contents are followed
  collection(site, type) {
    const c = this.keyed(`${type} ${site._site ??= nextSite++}${this.within()}`, () => {
      const c = this.newCls('host', this.clsOf(this.realm[type + 'Prototype']), type);
      c.type = type;
      c.held = new Slot(type + ' key');
      c.kept = new Slot(type + ' value');
      return c;
    });
    c.alloc = true;
    return c;
  }

  promiseCls(value = new Slot('promised'), reason = new Slot('reason')) {
    const p = this.newCls('host', this.clsOf(this.realm.PromisePrototype), 'Promise');
    p.type = 'Promise';
    p.alloc = true;
    p.value = value;
    p.reason = reason;
    return p;
  }

  // anything can happen to it from here on
  loosen(c) {
    if (c === this.watched) throw SHARED;
    if (c.iter !== null) return this.withdraw(c.iter);
    if ((c.realm ? c.loose : c.leaked) || this.frozen) return;
    if (!this.loosening) this.crowd = this.crowded();
    c.loose = true;
    this.loosenings++;
    if (!c.realm) c.leaked = true;
      else this.unleash(c);
    this.retire(c);
    c.why = this.loosening ? this.root_ : this.root_ = this.now;
    c.crowd = this.crowd;
    this.loosened.push(c);
    if (this.loosening) return;
    this.loosening = true;
    while (this.loosened.length) {
      const c = this.loosened.pop();
      if (c.kind === 'func' && c.fn.prototyped) this.field(c, 'prototype');
      if (!c.realm) for (const o of c.insts) for (const k of o.props.keys()) this.field(c, k);
      if (!c.realm) for (const f of c.fields.values()) if (f.exists && !implicit(f)) this.defines(f.name);
      if (!c.realm) for (const f of c.fields.values()) this.looseSlot(f, c.fn?.cls && f.name === 'prototype');
      if (c.elem) this.mix(c);
      for (const s of [ c.elem, c.extra ]) if (s) this.looseSlot(s);
      if (c.value) { this.looseSlot(c.value, true); this.looseSlot(c.reason, true); }
      if (c.anyAccess) for (const s of [ c.anyAccess.getter, c.anyAccess.setter ]) this.looseSlot(s, true);
      if (c.kept) this.looseSlot(c.kept);
      if (c.gives) this.looseSlot(c.gives, true);
      if (c.groups) this.looseSlot(c.groups, true);
      if (c.sent) { this.looseSlot(c.sent); this.looseSlot(c.ends, true); this.looseSlot(c.owner.thrown, true); }
      if (c.bound?.takes) this.write(c.bound.takes, ANY);
        else if (c.bound) for (const s of [ c.bound.f, c.bound.self, ...c.bound.args ]) this.looseSlot(s, true);
      if (c.kind === 'host' && c.held) this.looseSlot(c.held);
      if (c.enumerated) for (const n of c.enumerated) this.push(n);
      if (c.askers) for (const n of c.askers) this.push(n);
      if (c.numbered) for (const n of c.numbered) this.push(n);
      if (c.realm) continue;
      if (c.proto) this.loosen(c.proto);
      if (c.protoSlot) this.looseSlot(c.protoSlot, true);
      if (c.kind === 'func') this.enterGeneric(c);
    }
    this.loosening = false;
  }
  // what unknown code can do with one of the language's functions
  unleash(c) {
    if (c.unleashed) return;
    c.unleashed = !this.inRuntime(); // that knows what it does with proxies
    if (MOVES.test(c.native)) this.write(this.strays, ANY);
      else if (c.native === 'Reflect.construct') this.strayed = true;
      else if (/^Proxy/.test(c.native)) this.answersAll();
    this.secrets?.met(this.realm.paths.get(c.single) ?? c.native ?? 'other');
  }
  crowded() {
    if (!this.now) return false;
    const { c, i } = this.now, l = i.a.map(x => c.vals[x.id]).filter(v => v instanceof AV);
    return l.every(v => !(v.f & O) && v.o.every(x => !x.leaked || x.realm || x.crowd)) && l.some(v => v.o.length > 1);
  }
  // unknown code reading from it can run a getter with it as this
  fromUnknown(c) {
    for (; c; c = c.proto) if (c.protoSlot && c.protoSlot.av.f & O) return true;
    return false;
  }
  // general from here on, what is in it can keep a layout
  expose(c) {
    if (c === this.watched) throw SHARED;
    if (c.iter !== null) return this.withdraw(c.iter);
    if (c.loose || this.frozen) return;
    // always are, whatever is in them
    if (c.kind === 'host' && !c.leaked && (c.held || c.gives || c.bound || c.value)) return;
    if (!known(c) || this.fromUnknown(c) || c.fn?.title === null) return this.loosen(c);
    c.loose = true;
    this.loosenings++;
    this.retire(c);
    this.exposed.push(c);
    if (this.exposing) return;
    this.exposing = true;
    while (this.exposed.length) {
      const c = this.exposed.pop();
      if (c.leaked) continue;
      if (c.kind === 'func' && c.fn.prototyped) this.field(c, 'prototype');
      for (const o of c.insts) for (const k of o.props.keys()) this.field(c, k);
      for (const f of c.fields.values()) { this.exposeSlot(f, f.name === 'prototype' && c.kind === 'func'); for (const s of [ f.getter, f.setter ]) if (s) this.exposeSlot(s, true); }
      for (const s of [ c.elem, c.extra ]) if (s) this.exposeSlot(s);
      for (const s of [ c.protoSlot, c.groups ]) if (s) this.exposeSlot(s, true);
      for (const n of [ ...c.enumerated ?? [], ...c.askers ?? [], ...c.numbered ?? [] ]) this.push(n);
      if (c.proto && !c.proto.realm) this.expose(c.proto);
      const of = c.maker ?? (c.single?.protoOf ? this.clsOf(c.single.protoOf) : null);
      if (of) this.expose(of);
      if (c.kind === 'func') {
        const g = this.cloneFor(c, ANY, 0, null, true);
        for (const s of [ ...g.args, g.rest, g.thisv, g.newt, g.ret ]) if (s) this.exposeSlot(s);
      }
    }
    this.exposing = false;
  }
  // builtins written out only do objects with a layout
  retire(c) {
    if (!c.lent) return;
    for (const [ n, f ] of c.lent) {
      if (f.fn.goesOver && !c.leaked || c.kind === 'host' && overTable(f.fn.written)) continue;
      n.general = true;
      this.push(n);
      f.callers.delete(n);
      if (!f.callers.size) f.retired = true;
      if (f.iter !== null) this.withdraw(f.iter);
      c.lent.delete(n);
    }
  }
  exposeSlot(s, deep = false) {
    if (deep && !s.deep) { s.deep = true; for (const o of s.av.o) this.expose(o); }
    if (s.loose) return;
    s.loose = s.keep = true;
    for (const r of s.readers) this.push(r);
  }
  open(c) {
    if (c.realm || c.leaked || c.opened) return;
    c.opened = true;
    this.expose(c);
    if (!known(c) && c.kind !== 'host') return;
    for (const f of c.fields.values()) for (const s of [ f, f.getter, f.setter ]) if (s) this.openSlot(s);
    for (const s of [ c.elem, c.extra, c.held, c.kept ]) if (s) this.openSlot(s);
  }
  openSlot(s) {
    if (s.open) return;
    s.open = true;
    for (const o of s.av.o) this.open(o);
  }
  // keep: others see what is in it but can't change it
  // finding the value can make the slot general before it is in it
  start(s, v) {
    s.av = join(s.av, v);
    if (s.leaked) this.escape(v);
  }
  looseSlot(s, keep = false) {
    if (s.leaked && (keep || !s.keep)) return;
    s.loose = s.leaked = true;
    this.escape(s.av);
    if (s.getter) this.looseSlot(s.getter, true);
    if (s.setter) this.looseSlot(s.setter, true);
    s.keep = keep;
    if (!keep) s.av = ANY;
    for (const r of s.readers) this.push(r);
  }
  escape(av) {
    if (av.sym && this.secrets !== null) this.secrets.reveal(av.sym);
    for (const o of av.o) {
      if (o.realm) this.show(o);
      this.loosen(o);
    }
  }
  // one of the language's objects to unknown code
  show(o) {
    if (o.single && this.given?.size) this.giveOut(null, o.single);
    if (o.leaked || this.frozen) return;
    o.leaked = true;
    this.loosenings++;
    if (o === this.global) for (const f of o.fields.values()) if (f.runtime) this.escape(f.av);
    if (o.askers) for (const n of o.askers) this.push(n);
    this.seeWild();
  }
  // for what only asks: the language's own objects don't get to others that way. heir: it makes one that inherits from them
  lend(v, heir) {
    const own = v.o.filter(x => x.realm && x.kind !== 'native' && x !== this.global && !x.leaked);
    if (!own.length) return v;
    for (const x of own) { if (x.single && this.given?.size) this.giveOut(null, x.single); this.loosen(x); }
    if (heir) this.write(this.parents, V.withFlags(v, 0, own));
    return V.withFlags(v, -1, v.o.filter(x => !own.includes(x)));
  }
  // null when unknown
  holders(v) {
    if (v.f & O) return null;
    const out = new Set(), seen = new Set(), up = c => {
      if (seen.has(c)) return true;
      seen.add(c);
      if (c.single) out.add(c.single);
      return this.protosOf(c)?.every(up) === true;
    };
    return v.o.every(up) && this.primitiveProto(v.f).every(up) ? out : null;
  }
  // with all it inherits from, itself first
  chain(x) {
    const out = [ x ];
    for (const p of out) for (const q of this.protosOf(p) ?? EMPTY) if (!out.includes(q)) out.push(q);
    return out;
  }
  // to: what it gets
  moved(x, to = ANY) {
    if (x.kind === 'host' || x.kind === 'regexp') this.write(x.given ??= new Slot('prototypes of ' + x.name), to);
    if (x.moved) return;
    x.moved = true;
    for (const f of x.fields.values()) for (const n of f.readers) this.push(n);
    for (const n of x.askers ?? []) this.push(n);
  }
  // whether something can have given it another prototype
  mayMove(o) { return o.moved || (o.realm || o.leaked) && o.single !== this.realm.ObjectPrototype && !isBot(this.read(this.strays)); }
  // names only known when it runs can be __proto__. methods are looked up as if they never were, but who asks for the prototype gets what is there
  stray(x, k) {
    if (x.strayed || x.realm || !(k.f & (S | O)) && !k.o.length || !V.canBe(V.keyFacts(k), '__proto__')) return;
    x.strayed = true;
    for (const n of x.askers ?? []) this.push(n);
  }
  mayStray(o) { return o.strayed || o.leaked && !o.realm && !isBot(this.read(this.strayKeys)); }
  // whether a list, function, map ... can have lost the methods of its kind
  astray() {
    const given = this.strewnAs('__proto__');
    if (this.strayed || !isBot(this.strays.av) || given.f & (O | N) || given.o.length) return true;
    const { realm } = this, above = x => x.moved ? null : x.protoSlot ? x.protoSlot.av : x.proto ? objOf(x.proto) : NULL;
    const language = p => p.realm && p !== this.ObjectPrototype && (p.single === realm.FunctionPrototype || realm.paths.get(p.single)?.endsWith('.prototype'));
    // the prototypes of the language on some way up
    const all = (list, out, seen = new Set()) => {
      for (const p of list) if (!seen.has(p)) {
        seen.add(p);
        if (language(p)) out.add(p);
        all(p.protoSlot ? p.protoSlot.av.o : p.proto ? [ p.proto ] : EMPTY, out, seen);
      }
      return out;
    };
    // whether every way up has it
    const keeps = (p, top, seen = new Set()) => {
      if (p === top || seen.has(p)) return true;
      seen.add(p);
      const up = above(p);
      return up !== null && !(up.f & (O | N)) && up.o.every(q => keeps(q, top, seen));
    };
    for (const x of this.classes) if (x.moved || x.turned) {
      // what `super()` makes then can be of any kind
      if (x.realm || x.fn?.kind === 'derived') return true;
      const had = all([ x ], new Set());
      if (x.kind !== 'object') had.add(this.clsOf(realm[(KINDS[x.kind] ?? x.type) + 'Prototype']));
      if (had.size && (x.moved || x.turned.f & (O | N) || [ ...had ].some(top => !x.turned.o.every(p => keeps(p, top))))) return true;
    }
    return false;
  }
  // unknown code is taken to do that to no constructors of the language
  adrift(o) { return o.moved || o.realm && o.leaked && (o.kind !== 'native' || o.single === this.realm.FunctionPrototype) && this.mayMove(o); }
  // what a getter of the language gives for something it makes, null when it inherits none. sure: nothing of the program can be in its place
  getterOf(o, key) {
    const type = o.realm || o.protoSlot || isSymbolName(key) || key === 'lastIndex' ? null : o.kind === 'host' ? o.type : o.kind === 'regexp' ? 'RegExp' : null;
    const gets = type && o.proto && this.prototypeOf(o.proto, type) ? resultOf(this, `${type}.prototype.${key}$get`) : undefined;
    if (gets === undefined) return null;
    const own = this.field(o, key);
    this.asking(o);
    this.read(own);
    const sure = !own.exists && !(o.kind === 'regexp' && this.wild(o, key)) && !this.changed(o.proto, key) && !(o.given && this.astrayFrom(o, type, key)) &&
      (!o.leaked || !this.overlaid(key) && !this.onWay(this.read(this.strays), key));
    const av = gives(this, null, gets, objOf(o), []);
    return { av: av.f & O || av.o.length ? ANY : av, sure };
  }
  prototypeOf(p, type) { return p.realm && this.realm.paths.get(p.single) === type + '.prototype'; }
  // whether a prototype of the language can have something else there. that of all typed arrays isn't followed, it is above theirs
  changed(p, key) {
    const f = this.field(p, key);
    this.asking(p);
    this.read(f);
    return f.exists || p.deleted?.has(key) || p.deleted?.has(null) || p.anyName && V.canBe(p.facts, key) || !isBot(this.wildAt(key, p)) || !!p.single.under && this.adrift(p);
  }
  // whether one of the prototypes something was given leads to another property than that of its type
  astrayFrom(o, type, key) {
    const list = this.read(o.given), seen = new Set();
    const leads = x => {
      if (x.realm || seen.has(x)) return x.realm ? this.prototypeOf(x, type) : true;
      seen.add(x);
      const f = this.field(x, key);
      this.asking(x);
      this.read(f);
      if (f.exists || this.inExtra(x, key) || this.wild(x, key) || x.leaked && this.overlaid(key)) return false;
      const up = this.protosOf(x);
      return !!up?.length && up.every(leads);
    };
    return list.f !== 0 || !list.o.every(leads);
  }
  // whether something of that name is on one of these or further up, the language aside
  onWay(list, key) {
    for (const x of new Set(list.o.flatMap(x => this.chain(x)))) if (!x.realm) {
      const f = this.field(x, key);
      this.asking(x);
      this.read(f);
      if (f.exists || this.inExtra(x, key) || this.wild(x, key) || x.leaked && this.overlaid(key)) return true;
    }
    return false;
  }
  // the same for what isn't followed, asked at the end: 0 no, 1 something can be in front of the getter, 2 it can be another one
  fronted(key) {
    let n = this.fronts.get(key);
    if (n === undefined) this.fronts.set(key, n = this.frontsOf(key));
    return n;
  }
  frontsOf(key) {
    const { paths } = this.realm, has = p => p.realm && paths.get(p.single)?.endsWith('.prototype') && resultOf(this, `${paths.get(p.single)}.${key}$get`) !== undefined;
    const theirs = this.classes.filter(has), over = this.overlaid(key);
    if (theirs.some(p => this.changed(p, key)) || over && theirs.some(p => p.leaked || p.single.under)) return 2;
    if (over || !isBot(this.read(this.overlaySlot(null))) && (this.texts.has(key) || this.givenTo(key)) || (this.astrays ??= this.astray())) return 1;
    for (const x of this.classes) if (!x.realm) {
      if (x.given && this.getterOf(x, key)?.sure === false) return 1;
      if (x.fields.get(key)?.exists && this.chain(x).some(p => has(p) || this.protosOf(p) === null)) return 1;
    }
    return 0;
  }
  // one class can be many objects, so it can't inherit from itself
  loops(x, list, seen = new Set()) {
    for (const y of list) {
      if (y === x) return true;
      if (seen.has(y)) continue;
      seen.add(y);
      if (this.loops(x, y.protoSlot ? y.protoSlot.av.o : y.proto ? [ y.proto ] : EMPTY, seen)) return true;
    }
    return false;
  }
  reparent(o, p, fresh = false) {
    if (o.f || !o.o.every(known) || p.f & (O | U) || !p.o.every(x => known(x) || x.realm)) return false;
    const to = V.withFlags(p, N);
    if (o.o.some(x => this.loops(x, to.o))) return false;
    if (!isBot(to)) for (const x of o.o) {
      if (!x.protoSlot) {
        x.protoSlot = new Slot('prototype of ' + x.name);
        if (!fresh || p.f & ~N) x.protoSlot.av = x.proto ? objOf(x.proto) : NULL;
        for (const f of x.fields.values()) for (const n of f.readers) this.push(n);
        for (const n of x.askers ?? []) this.push(n);
      }
      if (!fresh) x.turned = join(x.turned ?? BOT, to);
      this.write(x.protoSlot, to);
      this.expose(x);
      for (const y of to.o) if (!y.realm) this.expose(y);
    }
    return true;
  }
  // false when it can be more than that
  // give(name, value) for all of its own that is enumerable, null for names only known at runtime and what they can be
  listed(y, give) {
    if (y.realm) return this.listedNative(y, give);
    this.expose(y);
    this.asking(y);
    if (y.kind === 'host' && !y.bound) return;
    if (this.now) (y.enumerated ??= new Set()).add(this.now);
    this.ownFields(y);
    for (const f of [ ...y.fields.values() ]) if (f.exists && f.listed && !isPrivate(f.name)) give(f.name, f.accessor ? this.gives(f, y) : this.read(f));
    if (y.elem && !isBot(this.read(y.elem))) give(null, this.read(y.elem), LENGTH);
    if (y.extra && !isBot(this.read(y.extra))) give(null, this.read(y.extra), this.lateNames(y));
    if (y.anyAccess) give(null, this.gives(y.anyAccess, y), this.lateNames(y));
  }
  // functions of the language have what the program gave them
  listedNative(y, give) {
    if (y.some) {
      if (this.now) this.overNatives.add(this.now);
      for (const o of this.it.touched.keys()) if (o.native) this.adorned.add(this.clsOf(o));
      if (isBot(this.wildAt(null, y))) { for (const x of this.adorned) this.listedNative(x, give); return; }
    }
    const list = y.some ? null : this.keysOf(y, [], true), shown = ([ k, p ]) => p.e && p.exists !== false && isSymbolName(k);
    if (list && !y.insts.some(o => [ ...o.props ].some(shown)) && ![ ...y.fields ].some(shown)) for (const k of list) give(k, this.lookup(y, k));
      else { this.unknown(); give(null, this.anything(), ANY); }
  }
  // what it was given under names only known at runtime can be called
  lateNames(x) { return x.kind === 'array' ? V.textOf(V.NUMBERS & (x.anyText ? x.facts : V.ALL_FACTS)) : join(V.textOf(x.facts), x.anySymbol ? V.SYMBOL : BOT); }
  copyAll(to, from) {
    if (to.f || !to.o.every(x => x.kind === 'object' && known(x)) || !from.o.every(listable)) return false;
    for (const x of to.o) this.expose(x);
    // each character of a text
    if (from.f & S && !(from.f & O)) for (const x of to.o) this.setAny(x, STRING, V.textOf(V.DIGITS));
    if (from.f & O) { this.unknown(); for (const x of to.o) this.setAny(x, ANY, ANY); }
    for (const y of from.o) this.listed(y, (k, v, any) => { for (const x of to.o) if (k === null) this.setAny(x, v, any); else this.writeField(this.field(x, k), v); });
    return true;
  }
  givenAs(key, from) {
    let r = BOT;
    for (const { o, v } of this.given.get(key) ?? []) if (!from || from.has(o)) if (o.props.get(key)?.v === v) r = join(r, this.avOf(v)); else this.giveOut(key);
    return r;
  }
  // the program has the name as a string
  ask(key, from = null) {
    for (const { o } of this.given.get(key) ?? []) if (!from || from.has(o)) this.write(this.askedOf(o), this.givenAs(key, new Set([ o ])));
  }
  askedOf(o) {
    let s = this.asked.get(o);
    if (!s) this.asked.set(o, s = new Slot('asked'));
    return s;
  }
  askedFrom(c, from) {
    let r = BOT;
    for (const o of from ?? this.holding) if (this.holding.has(o) && (from || o !== this.realm.global)) r = join(r, this.read(this.askedOf(o)));
    if (c.ssa.ops.has('forinkeys')) for (const [ k, l ] of [ ...this.given ]) if (l.some(x => x.o.props.get(k)?.e)) r = join(r, this.givenAs(k, from ?? this.elsewhere));
    return r;
  }
  // numbers: only what stands under one
  unasked(numbers = false) {
    return (this.hidden ??= [])[+numbers] ??= [ ...new Set([ ...this.given ].filter(([ k ]) => !numbers || String(Number(k)) === k).flatMap(([ , l ]) => l.map(x => this.clsOf(x.v)))) ].filter(isTyped);
  }
  // key: null for any, from: the object it comes from, but: one it does not
  giveOut(key = null, from = null, but = null) {
    if (this.frozen) return;
    for (const k of key === null ? [ ...this.given.keys() ] : this.given.has(key) ? [ key ] : []) {
      const l = this.given.get(k), rest = l?.filter(x => from ? x.o !== from : x.o === but);
      if (rest?.length === l?.length) continue; // giving one out can do the same for others
      if (rest.length) this.given.set(k, rest); else this.given.delete(k);
      for (const x of l) if (!rest.includes(x)) this.escape(this.avOf(x.v));
    }
  }
  genericClone(cls) { return this.clones.get(cls.id + 'g') ?? null; }
  enterGeneric(cls) {
    const c = this.cloneFor(cls, ANY, 0, null, true);
    c.open = true;
    this.awake(c);
    this.write(c.thisv, cls.fn.kind === 'constructor' ? OBJECT : ANY);
    this.write(c.newt, ANY);
    for (const s of c.args) this.write(s, ANY);
    for (const s of [ c.rest, c.all ]) if (s) this.write(s, ANY);
    this.looseSlot(c.ret, true);
    if (cls.fn.generator) this.escape(this.result(c));
    this.looseSlot(c.thrown, true);
  }
  strew(k, v) {
    if (V.numberedKey(k)) return;
    if (k.f & ~SYM || k.o.length) this.write(this.strewn, v);
    if (k.f & (SYM | O)) this.write(this.strewnSymbols, v);
  }
  // what unknown objects got under that name
  strewnAs(key) { return join(this.read(this.nameSlot(key)), this.read(isSymbolName(key) ? this.strewnSymbols : this.strewn)); }
  nameSlot(key) {
    let s = this.names.get(key);
    if (!s) this.names.set(key, s = new Slot('.' + key));
    return s;
  }

  writeName(key, v) {
    this.defines(key);
    this.write(this.nameSlot(key), v);
    this.write(this.nameSlot('*'), v);
  }

  // something that isn't followed is given a property by a definition, which an assignment is not: it can hide a getter of the language. key: null when it is only known at runtime
  overlay(key, v) { if (key === null && (this.now?.c.fn.library || this.inRuntime())) return; this.write(this.overlaySlot(key), v); }
  overlaySlot(key) {
    let s = this.overlays.get(key);
    if (!s) this.overlays.set(key, s = new Slot(key + ' defined'));
    return s;
  }
  overlaid(key) { return !isBot(this.read(this.overlaySlot(key))); }

  // a typed array with at least n elements. those of buffers that are moved away have none
  sized(av, n) { return this.detaches ? av : V.atLeast(av, n); }
  avOf(v) { return v instanceof HObj ? this.sized(objOf(this.clsOf(v), v), v.type in V.ELEMENTS ? v.list.length : 0) : v instanceof Moment ? V.int(-V.MAX_INT, V.MAX_INT) : constAV(v); }

  field(c, key) {
    let f = c.fields.get(key);
    if (f) return f;
    if (c === this.watched && this.it.watched.has(key)) throw SHARED;
    f = new Field(key, c);
    c.fields.set(key, f);
    if (c.realm && (key === 'undefined' || key === 'NaN' || key === 'Infinity') && c.single === this.realm.global) f.ro = true;
    if (isSymbolName(key)) {
      c.symbols = true;
      if (c.symbolRead) this.expose(c);
    }
    // reading these throws for some
    if (c.kind === 'func' && (key === 'caller' || key === 'arguments')) this.loosen(c);
    if (c.kind === 'func' && key === 'prototype' && c.fn?.generator) this.loosen(c);
    if (isNumber(key)) (c.digits ??= []).push(f);
    let has = 0;
    for (const o of c.insts) if (this.begin(f, o)) has++;
    if (has) if (c.realm) { f.exists = true; this.indexed(f); for (const n of c.enumerated ?? []) this.push(n); } else this.there(f);
    if (this.wild(c, key)) { f.absent = true; f.av = join(f.av, c.extra.av); }
    if (has < c.insts.length || this.absent.has(c.key + '.' + key)) f.absent = true;
    if (c.kind === 'func' && key === 'prototype' && !c.single && c.fn.prototyped) {
      this.there(f);
      f.e = false;
      f.ro = !!c.fn.cls;
      f.av = objOf(this.protoOf(c));
    }
    if (f.exists && (key === this.TO_PRIMITIVE || key === this.HAS_INSTANCE || key === this.TAG || key === this.ITERATOR)) for (const r of this.implicit.readers) this.push(r);
    if (!c.realm) if (c.leaked) this.looseSlot(f, c.fn?.cls && key === 'prototype'); else if (c.loose) { this.exposeSlot(f, key === 'prototype' && c.kind === 'func'); if (c.opened) this.openSlot(f); }
    return f;
  }
  // with what a static object has there
  begin(f, o) {
    const p = o.props.get(f.name);
    if (!p) return false;
    f.e = p.e;
    if (p.e) f.shown = true;
    if (p.get || p.set) {
      this.accessor(f);
      if (p.get) f.getter.av = join(f.getter.av, this.avOf(p.get));
      if (p.set) f.setter.av = join(f.setter.av, this.avOf(p.set));
      for (const x of [ f.getter, f.setter ]) if (x.loose || f.cls.realm) this.escape(x.av);
      return true;
    }
    this.start(f, this.avOf(p.v));
    if (p.ro) f.ro = true;
    if (p.fixed) f.fixed = true;
    return true;
  }
  ownFields(c) {
    if (c.iter !== null) this.withdraw(c.iter);
    if (c.fieldsOf === c.insts.length) return;
    c.fieldsOf = c.insts.length;
    for (const o of c.insts) for (const k of o.props.keys()) this.field(c, k);
  }
  // what is not in an array or a primitive is looked for in these
  indexed(f) {
    if (f.cls.realm && isNumber(f.name) && !this.beneath.includes(f) && (f.cls.single === this.realm.ObjectPrototype || this.primitiveProto(-1).includes(f.cls))) {
      this.beneath.push(f);
      for (const x of new Set(this.clones.values())) for (const i of x.ssa.instrs) if (i.op === 'getelem' || x.ssa.again?.has(i)) this.push(this.node(x, i));
    }
    if (!f.cls.realm || !isNumber(f.name) || f.cls.single !== this.realm.ArrayPrototype && f.cls.single !== this.realm.ObjectPrototype || this.above.includes(f)) return;
    this.above.push(f);
    for (const x of new Set(this.clones.values())) for (const i of x.ssa.instrs) if (i.op === 'getelem' || i.op === 'callm' || i.op === 'call' || x.ssa.again?.has(i)) this.push(this.node(x, i));
  }
  there(f) {
    this.alters(f.cls, f.name);
    // what was written under names only known at runtime can be there already
    if (!f.exists && (this.wild(f.cls, f.name) || f.cls.kind === 'array' && f.cls.anyText && V.canBe(f.cls.facts, f.name))) { f.absent = true; this.write(f, this.read(f.cls.extra)); }
    f.exists = true;
    if (this.secrets !== null && isSymbolName(f.name)) this.secrets.reveal(V.symbolOf(f.name));
    if (f.cls.realm && f.cls.kind === 'native') { this.adorned.add(f.cls); for (const n of this.overNatives) this.push(n); }
    this.indexed(f);
    this.maybeGone(f);
    if (f.cls.realm ? this.now : f.cls.leaked && !implicit(f)) this.defines(f.name);
  }
  // a match with a layout only has them as they were made. key: null for any that k can be
  alters(x, key, k = null) {
    if (!x.match || !isTyped(x) || !(key === null ? OF_MATCH.some(n => V.canBe(k ? V.keyFacts(k) : 0, n)) : OF_MATCH.includes(key))) return false;
    this.asking(x);
    this.expose(x);
    return true;
  }
  removed(c, key) {
    if (!c.deleted) { c.deleted = new Set(); for (const n of c.enumerated ?? []) this.push(n); }
    c.deleted.add(key);
  }
  gone(c, key) {
    this.removed(c, key);
    const f = this.field(c, key);
    if (f.exists) { this.maybeGone(f); this.write(f, UNDEF); } else for (const n of f.readers) this.push(n);
  }
  // whether reading it can call a function
  asksGlobal(name) { return [ this.realm.global, this.realm.ObjectPrototype ].some(o => this.field(this.clsOf(o), name).accessor); }
  keepsGlobal(name) { return this.realm.globals.has(name) && !this.clsOf(this.realm.global).deleted?.has(name); }
  // a runtime name can be any of them
  removes(c, key) {
    if (!c.realm) return;
    if (key !== null) return this.gone(c, key);
    for (const k of c.single?.props.keys() ?? []) if (!c.deleted?.has(k)) this.gone(c, k);
  }
  maybeGone(f) {
    const { deleted } = f.cls;
    if (!deleted || f.absent || !deleted.has(null) && !deleted.has(f.name) && !(deleted.has(NUMBERS) && NUMBERED_NAME.test(f.name))) return;
    f.absent = true;
    for (const r of [ ...f.readers, ...f.cls.enumerated ?? [] ]) this.push(r);
  }
  defines(name) {
    if (this.defined.has(name)) return;
    this.defined.add(name);
    if (this.secrets !== null && isSymbolName(name)) this.secrets.reveal(V.symbolOf(name));
    for (const n of this.methodUsers.get(name) ?? []) this.push(n);
  }
  // a proxy can have methods of any name, those of the runtime don't
  answersAll() {
    if (this.answered || this.inRuntime()) return;
    this.answered = true;
    for (const l of this.methodUsers.values()) for (const n of l) this.push(n);
  }
  // whether the program can have put something of that name where it isn't followed
  givenTo(name) {
    const l = this.methodUsers.get(name);
    if (this.now) if (l) l.add(this.now); else this.methodUsers.set(name, new Set([ this.now ]));
    return this.defined.has(name) || this.renames && this.texts.has(name);
  }
  // named after one of the language's symbols
  customizes(v, symbol) {
    const names = [ symbolName(this.realm.globals.get('Symbol').props.get(symbol).v), 'exec', 'flags' ];
    if (this.now) for (const x of names) { const l = this.methodUsers.get(x); if (l) l.add(this.now); else this.methodUsers.set(x, new Set([ this.now ])); }
    const says = p => names.some(x => {
      const f = this.field(p, x), av = this.read(f), given = p.realm && p.single.props.get(x);
      if (p.realm) { this.asking(p); if (p.anyName && V.canBe(p.facts, x) || p.deleted?.has(x)) return true; }
      if (given && given.v?.native !== 'RegExp.prototype.exec') return true;
      return f.exists && !(p.realm && av.o.length === 1 && !av.f && av.o[0].native === 'RegExp.prototype.exec');
    });
    if (says(this.clsOf(this.realm.RegExpPrototype))) return true;
    for (const x of v.o) if (known(x)) for (let p = x; p && !p.realm; p = p.proto) if (p.protoSlot || (x.kind === 'regexp' ? says(p) : this.has(p, names[0]))) return true;
    return ((v.f & O) !== 0 || v.o.some(x => !known(x) && !(symbol === 'species' && isKnownPromise(x) && this.ownPromises()))) && this.defined.has(names[0]);
  }
  // whether promises are still asked for the constructor of the language, which gives itself
  ownPromises() {
    const { f, o } = this.lookup(this.clsOf(this.realm.PromisePrototype), 'constructor'), said = this.field(this.clsOf(this.realm.globals.get('Promise')), this.SPECIES);
    this.read(said);
    return !said.exists && !f && o.length === 1 && o[0].native === 'Promise';
  }
  renamed(k, v) {
    if (this.renames || !(k.f & (S | O)) || k.f === S && k.s || !(v.f & O) && !v.o.some(x => x.kind === 'func' || x.kind === 'native' || x.kind === 'host')) return;
    this.renames = true;
    for (const [ name, l ] of this.methodUsers) if (this.texts.has(name)) for (const n of l) this.push(n);
  }
  // whether what the language's own things inherit from is only changed where that is seen
  untouched() {
    if (this.ownLibrary || this.reached) return false; // the library is for all programs
    if (this.now) this.walkers.add(this.now);
    else if (this.frozen && !this.walkers.size) { this.walkers.add(null); this.reached = this.asksAbove(); }
    return !this.reached;
  }
  // nothing of the program is called by the language's iterators
  plainIterators(...others) {
    return this.untouched() && [ 'return', ...others ].every(k => { const r = this.lookup(this.clsOf(this.realm.ObjectPrototype), k); return !(r.f & O) && !r.o.length; });
  }
  // only a program that asks for what unknown things inherit from can do that
  checkTouched() {
    if (!this.walkers.size || this.reached) return;
    this.now = null;
    this.reached = this.asksAbove();
    if (this.reached) for (const n of this.walkers) this.push(n);
  }
  // generators inherit from the prototype of their function: where the program can put another next there they are asked for it
  checkGenerators() {
    const all = [ ...new Set(this.clones.values()) ], made = c => this.byKey.get('host generator ' + c.id), open = all.filter(c => c.cls && c.fn.generator && !(this.steered && (c.fn.async || made(c)?.leaked)));
    if (!open.length) return;
    this.now = null;
    const defines = f => f.o.some(x => DEFINES.test(x.native));
    for (const c of all) for (const i of c.ssa.protos ??= c.ssa.instrs.filter(i => i.op === 'call' || i.op === 'callm' || i.op === 'getelem' || i.op === 'setelem' || (i.op === 'getprop' || i.op === 'setprop') && i.x === 'prototype')) {
      if (!c.reach[i.b.id]) continue;
      const calls = i.op.startsWith('call'), x = i.a[calls ? i.op === 'call' ? 2 : 1 : 0];
      if (!x) continue;
      const o = c.vals[x.id], named = i.x === 'prototype', some = open.filter(({ cls }) => o.o.includes(cls) || named && o.f & O && cls.leaked);
      if (!some.length) continue;
      if (calls ? !defines(i.op === 'call' ? c.vals[i.a[0].id] : c.vals[i.a[0].id].o.reduce((r, x) => join(r, this.lookup(x, i.x.key)), BOT)) : !named && !V.canBe(V.keyFacts(c.vals[i.a[1].id]), 'prototype') || i.op.startsWith('get') && !this.changes(c, i)) continue;
      this.steered = true;
      for (const c of some) { const g = made(c); if (g) this.escape(objOf(g)); }
    }
  }
  asksAbove() {
    if ([ 'Object', 'Reflect' ].some(x => this.byObj.get(this.realm.functions.get(x + '.getPrototypeOf'))?.leaked)) return true;
    for (const c of new Set(this.clones.values())) for (const i of c.ssa.asks ??= c.ssa.instrs.filter(i => i.op === 'call' || i.op === 'callm' || i.op === 'getelem' || i.op === 'getprop' && ABOVE.has(i.x) || i.op === 'global' && ABOVE.has(i.x.name ?? i.x)))
      if (c.reach[i.b.id] && this.reaches(c, i)) return true;
    return false;
  }
  reaches(c, i) {
    const above = f => f.o.some(x => GET_PROTOTYPE.test(x.native)), known = (c.vals[i.id].f & O) === 0;
    if (i.op === 'getprop' && i.x === '__proto__') return !known && this.changes(c, i);
    if (i.op === 'getprop' || i.op === 'global') return !known && i.uses.some(u => c.reach[u.b.id] && (u.op === 'getprop' ? u.x === 'prototype' && this.changes(c, u) : i.x !== 'constructor' && u.op !== 'typeof' && u.op !== 'callm'));
    // an iterator of the language, by a key that is computed
    const asks = (x, key) => !known && c.vals[x.id].o.some(y => y.type === 'iterator') && V.canBe(V.keyFacts(c.vals[key.id]), '__proto__') && this.changes(c, i);
    if (i.op === 'getelem') return asks(i.a[0], i.a[1]);
    const o = c.vals[i.a[0].id], given = i.a.slice(1).some(x => above(c.vals[x.id]));
    if (i.op === 'call') return above(o) && !known && this.changes(c, i) || given && (o.f !== 0 || o.o.some(x => x.kind !== 'func'));
    return given || above(o) || !known && (o.f & O && i.x.key === 'getPrototypeOf' || o.o.some(x => i.x.key !== '__proto__' && above(this.lookup(x, i.x.key)))) && this.changes(c, i) || i.x.key === 'get' && i.a.length > 2 && asks(i.a[1], i.a[2]);
  }
  // whether p could get other methods for iterating and becoming a number, or go where that isn't seen
  changes(c, p, seen = new Set()) {
    const n = this.node(c, p);
    if (seen.has(n)) return false;
    seen.add(n);
    const looks = (f, at) => !f.f && f.o.length > 0 && f.o.every(x => LOOKS.test(x.native) || /^(Object|Reflect)\.setPrototypeOf$/.test(x.native) && at === 1);
    return p.uses.some(u => {
      if (!c.reach[u.b.id]) return false;
      const at = u.a.lastIndexOf(p), o = c.vals[u.a[0].id];
      switch (u.op) {
        case 'phi': case 'refine': case 'tdz': return this.changes(c, u, seen);
        case 'bin': case 'un': case 'br': case 'typeof': case 'instanceof': case 'in': case 'getelem': return false;
        case 'getprop': return u.x === 'prototype' && this.changes(c, u, seen);
        case 'setvar': case 'setmem': case 'makeenv': {
          const vars = u.op === 'makeenv' ? u.x.env.filter((_, n) => u.a[n + 2] === p) : [ u.x ];
          return [ ...new Set(this.clones.values()) ].some(d => d.ssa.instrs.some(x => (x.op === 'getvar' || x.op === 'getmem') && vars.includes(x.x) && d.reach[x.b.id] && this.changes(d, x, seen)));
        }
        case 'setprop': return at > 0 || [ 'next', 'return', 'throw', this.ITERATOR, 'valueOf', this.TO_PRIMITIVE ].includes(u.x);
        case 'rt': return u.x.name !== 'setproto';
        case 'call': return !looks(o, at - 2);
        case 'callm': return at === 0 ? /^__define/.test(u.x.key) : !looks(u.x.key === 'call' ? o : o.o.reduce((r, x) => join(r, this.lookup(x, u.x.key)), V.withFlags(o, -1, [])), at - 1);
      }
      return true;
    });
  }
  renamesFn(o, k = null) {
    const key = k && constOf(k)?.v;
    if ((!key || key === 'name' || key === 'length') && (o.f & O || o.o.some(x => x.kind === 'func'))) this.write(this.fnNames, V.TRUE);
  }
  onlyLanguage(name, on) {
    if (this.givenTo(name) || this.answered) return false;
    if (!this.natives) {
      this.natives = new Map();
      const seen = new Set(), visit = (o, depth) => {
        if (!(o instanceof HObj) || seen.has(o)) return;
        seen.add(o);
        for (const [ k, p ] of o.props) {
          const n = p.v instanceof HObj && p.v.native;
          if (n) { const l = this.natives.get(k); if (l) l.push(n); else this.natives.set(k, [ n ]); }
          if (depth < 3) visit(p.v, depth + 1);
        }
      };
      for (const v of this.realm.globals.values()) visit(v, 0);
    }
    return this.natives.get(name)?.every(n => on.test(n)) ?? false;
  }
  accessor(f) {
    if (f.accessor) return;
    f.accessor = true;
    for (const n of f.readers) this.push(n);
    // the general implementation calls accessors for names only known at runtime
    if (!f.cls.accessors || f.cls.realm) for (const n of f.cls.askers ?? []) this.push(n);
    f.cls.accessors = true;
    if (!f.cls.realm) if (isPrivate(f.name) || f.cls.kind === 'array') this.loosen(f.cls); else if (f.cls.anyKey) this.expose(f.cls);
    f.getter = new Slot('get ' + f.name);
    f.setter = new Slot('set ' + f.name);
    if (f.loose) for (const x of [ f.getter, f.setter ]) { x.loose = x.keep = x.deep = true; x.leaked = f.leaked; }
    for (const r of f.readers) this.push(r);
  }
  // whether reading it from one of the language's own objects runs nothing
  holds(p, key) {
    for (; p?.realm; p = p.proto) {
      const f = this.field(p, key);
      if (f.accessor || p.anyAccess || p.single?.unknown?.has(key)) return false;
      if (f.exists && !f.absent) return true;
      if (p.moved || p.protoSlot) return false;
    }
    return false;
  }
  // a global there from the start that nothing removes
  lasting(name) {
    const c = this.clsOf(this.realm.global), f = c.fields.get(name);
    return !c.leaked && !!f && f.exists && !f.absent && !f.accessor;
  }
  has(c, key) {
    if (this.now) addReader(this.implicit, this.now);
    const list = this.protosOf(c), f = this.field(c, key);
    this.read(f);
    if (c.leaked && key === this.HAS_INSTANCE && this.customizes(OBJECT, 'hasInstance')) return true;
    return f.exists || c.anything && (key === this.ITERATOR || key === this.HAS_INSTANCE || key === this.TO_PRIMITIVE) || c.extra !== null && !isBot(c.extra.av) && c.anySymbol === true || list !== null && list.some(p => !p.realm && this.has(p, key));
  }
  spreads(v) { return v.o.some(x => { const r = this.lookup(x, this.SPREADABLE); return (r.f & ~U) !== 0 || r.o.length > 0; }); }
  // whether a method says what is an instance
  // whether instanceof calls something: a method that says what is an instance, or a getter for the prototype
  // functions made by bind answer for what they were bound from
  answers(f) {
    if (f.f & O) this.write(this.instances, BOOLEAN);
    for (const x of f.o) if (x.bound || x.fn?.bound) { this.write(this.instances, BOOLEAN); this.loosen(x); }
  }
  decides(f) { return f.o.some(x => x.bound || x.fn?.bound || this.has(x, this.HAS_INSTANCE) || this.gets(x, 'prototype')); }
  gets(x, key) { const f = this.field(x, key); this.read(f); return !!f.accessor; }
  // used with an unknown key, or gone through
  anyKey(x) {
    for (let p = x; p && !p.realm; p = p.proto) {
      if (p.anyKey) return;
      p.anyKey = true;
      if (p.accessors) this.expose(p);
    }
  }
  // whether the layout can tell all names an object has and inherits
  searched(x, k) {
    if (!isTyped(x) || x.kind !== 'object' && x.kind !== 'array' || x.match) return false;
    this.anyKey(x);
    this.anySymbol(objOf(x), k);
    let p = x;
    for (; p && isTyped(p); p = p.proto) {
      if (p.protoSlot || p !== x && (!p.single || p.kind !== 'object')) return false;
      this.asking(p);
      if (this.now && !this.frozen) (p.enumerated ??= new Set()).add(this.now);
      this.ownFields(p);
      for (const f of p.fields.values()) if (f.exists && f.absent) return false;
    }
    return !p || !!p.single;
  }
  protoOf(x) {
    if (x.loose && !x.fields.has('prototype') && !x.single) this.field(x, 'prototype');
    return this.keyed('proto of ' + x.id, () => {
      const p = this.newCls('object', this.ObjectPrototype, x.fn.name + '.prototype');
      p.maker = p.owner = x;
      p.alloc = p.late = true;
      const f = new Field('constructor', p);
      f.exists = true;
      f.e = false;
      f.av = objOf(x);
      p.fields.set('constructor', f);
      return p;
    });
  }
  // null when that can be anything
  protosOf(c) {
    if (c.realm) this.asking(c);
    if (this.adrift(c) || c.gives) return null; // an iterator has a different one for all it can go over
    if (!c.protoSlot) return c.proto ? [ c.proto ] : EMPTY;
    const v = this.read(c.protoSlot);
    return v.f & O ? null : v.o;
  }

  envOf(env) {
    // scopes nothing is captured from have none at runtime
    while (env?.parent && !env.scope.env.length) env = env.parent;
    if (!env) return null;
    let e = this.envs.get(env);
    if (!e) {
      this.envs.set(env, e = new EnvD(this.nextId++, env.scope, this.envOf(env.parent), env));
      this.newEnvs.push(e);
    }
    return e;
  }
  rootEnv(e) {
    if (!(e instanceof EnvD)) return null;
    while (e?.into) e = e.into;
    return e;
  }
  unify(x, y) {
    x = this.rootEnv(x); y = this.rootEnv(y);
    if (x === y || !x || !y) return x;
    if (x.scope !== y.scope) throw new Error('environments of different scopes');
    if (y.env && !x.env) [ x, y ] = [ y, x ];
    y.into = x;
    x.shared = true;
    x.all.push(...y.all);
    for (const [ b, t ] of x.vars) if (!y.vars.has(b)) for (const e of y.all) this.write(t, this.initial(e, b));
    for (const [ b, s ] of y.vars) {
      const t = this.varSlot(x, b);
      for (const r of s.readers) { addReader(t, r); this.push(r); }
      takeWriters(t, s);
      t.written ||= s.written;
      this.write(t, s.av);
    }
    x.parent = this.unify(x.parent, y.parent) ?? x.parent;
    return x;
  }
  varSlot(e, b) {
    if (!(e instanceof EnvD)) e = null;
    while (e && e.scope !== b.scope) e = e.parent;
    e = this.rootEnv(e);
    if (!e) throw new Error('no environment for ' + b.name);
    let s = e.vars.get(b);
    if (!s) {
      e.vars.set(b, s = new Slot(b.name));
      s.place = true;
      s.env = e;
      s.binding = b;
      for (const x of e.all) this.start(s, this.initial(x, b));
    }
    return s;
  }
  initial(e, b) {
    if (!e.env) return b.kind === 'var' && this.absent.has('var ' + b.id) ? UNDEF : BOT;
    const c = e.env.cells.get(b);
    return !c.tdz ? this.avOf(c.value) : b.early ? V.UNSET : BOT;
  }

  ssaOf(fn, body) {
    let s = this.ssas.get(fn);
    if (!s) {
      s = CODE.get(fn);
      if (!s) CODE.set(fn, s = build(fn, body, this.root.scope, fn.part && this.ssaOf(fn.part), () => this.namesIterator));
      this.ssas.set(fn, s);
      this.programSize += s.instrs.length;
      fn.argsObject ??= fn.usesArguments ? s.ops.has('arguments') && (fn.rest !== null || fn.async || fn.generator || !s.instrs.every(i => i.op !== 'arguments' || onlyRead(i))) :
        fn.rest !== null && (fn.async || fn.generator || s.instrs.length > COUNTED || !s.instrs.some(i => i.op === 'rt' && i.x.name === 'restargs' && i.uses.length && onlyRead(i)));
      const lists = fn.async || fn.generator || fn.usesArguments && fn.rest !== null ? [] : s.instrs.filter(i => i.uses.length && (i.op === 'arguments' || i.op === 'rt' && i.x.name === 'restargs'));
      fn.readsList = lists.length > 0 && lists.every(i => onlyRead(i));
    }
    return s;
  }
  newClone(key, cls, fn, ssa) {
    const c = new Clone(this.nextClone++, cls, fn, ssa);
    this.clones.set(key, c);
    return c;
  }
  literals(cls, lits) {
    const { fn } = cls;
    const named = fn.rest ?? fn.params.length;
    if (!lits || !lits.some((x, n) => x && n < named)) return '';
    fn.loops ??= this.ssaOf(fn).blocks.some(b => b.preds.some(p => p.id >= b.id));
    if (!fn.loops || fn.usesArguments) return '';
    const key = 'l' + lits.slice(0, named).map(x => x ?? '').join();
    let seen = this.versions.get(cls);
    if (!seen) this.versions.set(cls, seen = new Set());
    if (!seen.has(key)) {
      if (seen.size >= 4 || this.frozen) return '';
      seen.add(key);
    }
    return key;
  }
  // small functions get a version for each function they are given to call
  callbacks(cls, args) {
    const { fn } = cls;
    if (!args || !args.length || !fn.params.length || fn.usesArguments || cls.how !== undefined && !fn.part) return '';
    const ssa = this.ssaOf(fn), takes = ssa.calls ??= fn.part ? [ fn.asks ] : callsOf(ssa);
    if (!takes.length) return '';
    let key = `f${cls.id}`;
    for (const n of takes) {
      const v = args[n];
      if (v !== undefined && v.f === 0 && v.o.length === 1 && v.o[0].kind === 'func' && v.o[0].alloc) key += `c${n}:${v.o[0].id}`;
    }
    if (key === `f${cls.id}`) return '';
    let seen = this.given_.get(fn);
    if (!seen) this.given_.set(fn, seen = new Map([ [ '', 0 ] ])); // with how many there are
    let own = seen.get(key);
    if (own === undefined) {
      if (this.frozen) return '';
      // unknown code can call them with anything. the first call decides, later ones and the emitter get the same
      own = +(seen.get('') < CALLBACKS && !cls.leaked && takes.some(n => { const v = args[n]; return v !== undefined && v.f === 0 && v.o.length === 1 && !v.o[0].leaked; }));
      seen.set(key, own);
      seen.set('', seen.get('') + own);
    }
    return own ? key : '';
  }
  cloneFor(cls, thisv, argc, lits, generic = false, args = null) {
    const c = this.versionFor(cls, thisv, argc, lits, generic, args);
    if (this.frozen) return c;
    if (this.now) {
      c.callers.add(this.now);
      // what async functions throw rejects the promise they give
      if (!c.fn.async || c.fn.generator) this.write(this.rejecting ?? this.thrownBy(this.now), this.read(c.thrown));
    } else c.rooted = true;
    return c;
  }
  // whether each number of arguments has a version, that reads them where they are. argc is null when unknown
  counted(fn, argc, generic) {
    if (!fn.usesArguments && fn.rest === null) return false;
    this.ssaOf(fn);
    if (fn.argsObject || fn.usesArguments) return !fn.argsObject;
    if (generic || argc === null) return false;
    let seen = this.counts.get(fn);
    if (!seen) this.counts.set(fn, seen = new Set());
    if (seen.size < COUNTS && !this.frozen) seen.add(argc);
    return seen.has(argc);
  }
  versionFor(cls, thisv, argc, lits, generic, args) {
    const fn = cls.fn, mode = generic ? null : this.modes.get(fn);
    if (mode === 'general') {
      const g = this.clones.get(cls.id + 'g');
      if (g && (g.open || this.frozen)) return g;
      if (this.frozen) throw new NoClone('no general version of ' + cls.name);
      this.enterGeneric(cls);
      return this.clones.get(cls.id + 'g');
    }
    if (mode === 'shared') {
      const c = this.sharedOf(cls);
      if (c) return this.frozen ? c : this.join(c, cls, argc);
    }
    const counted = this.counted(fn, argc, generic);
    let key = String(cls.id), custom = null;
    if (generic) {
      key += 'g';
      if (counted && !fn.readsList) { this.argsObject(fn); return this.cloneFor(cls, thisv, argc, lits, true); }
    } else {
      if ((fn.usesThis || fn.kind === 'derived') && !fn.arrow && thisv.o.length === 1 && thisv.f === 0) { custom = thisv.o[0]; key += 't' + custom.id; }
      if (counted) key += 'a' + argc;
    }
    const given = generic ? '' : this.callbacks(cls, args), lit = generic ? '' : this.literals(cls, lits) + given;
    key += lit;
    const secrets = this.secrets && this.secrets.among(cls, args);
    if (secrets !== null) key += secretKey(secrets);
    let c = this.clones.get(key);
    if (this.frozen && !(c && (generic || this.takes(c, thisv, args)))) {
      // a fast version knows more about the values than the analysis did, so the key can be that of a version made for other calls
      const per = this.perFn.get(fn), fits = x => x.cls === cls && !x.generic && (x.argc ?? argc) === argc && (!x.custom || x.custom === custom);
      c = (generic ? secrets === null ? this.clones.get(String(cls.id)) : null : per && [ ...per.list.filter(fits), this.sharedOf(cls) ].find(x => x && this.takes(x, thisv, args))) ?? (this.only ? null : c);
      if (!c) throw new NoClone('no clone for ' + key);
    }
    const shared = c || generic ? null : this.sharedOf(cls);
    if (shared) return this.join(shared, cls, argc);
    if (!c) {
      const ssa = this.ssaOf(fn);
      let per = this.perFn.get(fn);
      if (!per) this.perFn.set(fn, per = { list: [], shared: [] });
      // those with a rest parameter share one that gets an array
      const all = () => {
        const home = this.homeOf(cls), t = this.make(`s${fn.id} ${home?.id}`, cls, ssa, null, counted && fn.rest === null ? argc : null, false);
        t.home = home;
        per.shared.push(t);
        return this.join(t, cls, argc);
      };
      if (mode === 'shared') return all();
      // past this much code or this many versions, one takes the rest
      if (per.list.length && (per.list.length >= MAX_VERSIONS && per.list.length * ssa.instrs.length > MOST || this.cloned + ssa.instrs.length > this.programSize * 3 + 200000)) {
        if (!generic) return all();
        const g = per.generic;
        if (g) { this.secrets?.giveUp(fn); this.join(g, cls, 0); this.clones.set(key, g); return g; }
      }
      c = this.make(key, cls, ssa, custom, counted && !generic ? argc : null, generic, given !== '' && !fn.part);
      per.list.push(c);
      if (secrets !== null) {
        c.secrets = secrets;
        if (generic) for (const s of [ ...c.args, c.rest, c.thisv, c.newt, c.ret ]) if (s) this.exposeSlot(s);
      } else if (generic) per.generic ??= c;
    }
    return c;
  }
  // the environment of the module or other big function a closure is made in
  homeOf(cls) {
    let e = cls.env;
    while (e && !isWide(e.scope.func)) e = e.parent;
    while (e?.parent?.scope.func === e?.scope.func && e) e = e.parent;
    return this.rootEnv(e);
  }
  // the version that takes all calls. a big function that ran twice has two of each in it
  sharedOf(cls) {
    const l = this.perFn.get(cls.fn)?.shared;
    if (!l?.length) return null;
    const home = this.homeOf(cls);
    return l.find(c => this.rootEnv(c.home) === home) ?? null;
  }
  argsObject(fn) {
    if (fn.argsObject) return;
    fn.argsObject = true;
    for (const c of this.perFn.get(fn)?.list ?? []) for (const r of c.ret.readers) this.push(r);
  }
  // what is done with the list needs an object
  needsList(c) {
    if (!c.any) { this.argsObject(c.fn); return BOT; }
    c.any = c.argcs = false;
    for (const i of c.ssa.instrs) if (c.vals[i.id] instanceof AV && c.vals[i.id].f & ARGS) { c.vals[i.id] = BOT; this.push(this.node(c, i)); }
    return BOT;
  }
  make(key, cls, ssa, custom, argc, generic, given = false) {
    const { fn } = cls, c = this.newClone(key, cls, fn, ssa);
    if (given) {
      let w = this.givens.get(key);
      if (!w) this.givens.set(key, w = new Within(`g${this.givens.size}`, this.split !== null && custom && custom.site !== undefined ? custom : cls.ctx ?? null));
      c.within = w;
    }
    this.cloned += ssa.instrs.length;
    c.env = cls.env;
    c.custom = custom;
    c.generic = generic;
    c.self.av = objOf(cls, cls.single);
    c.argc = argc;
    c.any = c.argcs = generic && fn.readsList;
    const n = argc !== null && fn.rest !== null ? Math.max(+fn.rest, argc) : Math.max(fn.params.length, fn.node.params.length, argc);
    c.ret.place = !fn.async && !fn.generator;
    for (let i = 0; i < n; i++) { const s = new Slot('arg' + i); s.given = true; s.place = !fn.usesArguments && i < Math.min(fn.params.length, fn.rest ?? Infinity); c.args.push(s); }
    if (fn.rest !== null && argc === null) c.rest = c.args[+fn.rest];
    if (fn.usesArguments && (fn.argsObject || c.any)) c.all = new Slot('arguments');
    if (fn.generator && fn.async) { this.looseSlot(c.ret, true); this.looseSlot(c.thrown, true); }
    if (!generic || fn.generator || fn.async) this.awake(c);
    return c;
  }
  // the hook for rejections can get it
  promised(p) { this.write(this.promises, objOf(p)); }
  thrownBy({ c, i }) {
    const mark = c.ssa.ops.has('trypush') && tries(c.ssa).get(i).at(-1);
    return mark ? this.caughtBy(c, mark) : c.thrown;
  }
  // going on with a generator: what its function throws comes out here, not where it was made
  resumes(g) {
    this.asking(g);
    if (g.sent && !this.frozen) this.write(this.rejecting ?? this.thrownBy(this.now), this.read(g.owner.thrown));
  }
  caughtBy(c, mark) {
    c.caught ??= new Map();
    let s = c.caught.get(mark);
    if (!s) c.caught.set(mark, s = new Slot('caught'));
    return s;
  }
  awake(c) {
    if (c.awake) return;
    c.awake = true;
    this.enter(c);
  }
  join(c, cls, argc) {
    c.merged = true;
    if (cls.env !== c.env) c.env = this.unify(c.env, cls.env);
    this.write(c.self, objOf(cls, cls.single));
    if (c.argc !== null && c.argc !== argc) {
      while (c.args.length < argc) c.args.push(new Slot('arg' + c.args.length));
      const known = c.argcs;
      c.argcs = true;
      for (let i = Math.min(c.argc, argc); i < c.args.length; i++) this.write(c.args[i], UNDEF);
      if (!known || c.argc < argc) {
        c.argc = Math.max(c.argc, argc);
        for (const i of c.ssa.instrs) if (i.a.some(x => c.vals[x.id] instanceof AV && c.vals[x.id].f & ARGS)) {
          this.push(this.node(c, i));
          if (i.op === 'rt' && i.x.name === 'getiter') for (const u of i.uses) this.push(this.node(c, u));
        }
      }
    }
    return c;
  }
  enter(c) {
    c.reach[0] = 1;
    this.pushBlock(c, 0);
  }

  // last: the slot it read last
  node(c, i) { return c.nodes[i.id] ??= { c, i, queued: false, general: false, last: null }; }
  push(n) {
    // the others are done and must not see what is assumed here
    if (this.only && n.c !== this.only) return;
    if (n.queued) return;
    n.queued = true;
    this.work.push(n);
  }
  // a value has changed
  pushUsers(c, i) {
    for (const u of i.uses) this.push(this.node(c, u));
    if (c.ssa.wakes !== null) for (const u of c.ssa.wakes.get(i) ?? EMPTY) this.push(this.node(c, u));
  }
  pushBlock(c, id) {
    const b = c.ssa.blocks[id];
    for (let i = b.ins.length - 1; i >= 0; i--) this.push(this.node(c, b.ins[i]));
    for (let i = b.phis.length - 1; i >= 0; i--) this.push(this.node(c, b.phis[i]));
  }
  edge(c, from, to) {
    let fresh = false;
    const e = c.edges, { preds, first } = to;
    if (preds.length < 32) { for (let j = 0; j < preds.length; j++) if (preds[j] === from && !e[first + j]) { e[first + j] = 1; fresh = true; } }
    else {
      let at = from.places?.get(to);
      if (at === undefined) {
        at = [];
        for (let j = 0; j < preds.length; j++) if (preds[j] === from) at.push(j);
        (from.places ??= new Map()).set(to, at);
      }
      for (const j of at) if (!e[first + j]) { e[first + j] = 1; fresh = true; }
    }
    if (!fresh) return;
    if (!c.reach[to.id]) {
      c.reach[to.id] = 1;
      this.pushBlock(c, to.id);
    } else for (const p of to.phis) this.push(this.node(c, p));
  }

  read(slot) {
    const { now } = this;
    if (now && now.last !== slot && (!this.frozen || this.quiet === 1)) {
      addReader(slot, now);
      now.last = slot;
    }
    return slot.av;
  }
  write(slot, av, first = false) {
    if (this.frozen) return;
    if (av.sym && this.secrets !== null && (!slot.place || slot.loose && !slot.keep)) this.secrets.reveal(av.sym);
    if (slot.of && !first) this.mix(slot.of);
    if (slot.loose) {
      if (slot.leaked) this.escape(av); else if (slot.open) for (const o of av.o) this.open(o); else if (slot.deep) for (const o of av.o) this.expose(o);
      if (!slot.keep) return;
    }
    if (this.now) {
      if (!slot.written) {
        slot.written = true;
        if (slot.cls?.insts.length > 1) for (const r of slot.readers) this.push(r);
      }
      (slot.writers ??= new Set()).add(this.now);
    }
    let n = join(slot.av, av);
    if (n === slot.av) return;
    if (n.o.length > MANY) this.gather(n.o);
    if (++slot.grows > 4) n = V.widen(slot.av, n);
    // each object can come and go once
    if (slot.grows > 2000 + 4 * this.classes.length) throw new Error('slot keeps growing ' + slot.name);
    slot.av = n;
    for (const r of slot.readers) this.push(r);
  }
  writeField(f, av, defined = false) {
    if (this.frozen) return;
    if (this.now) f.runtime = true;
    if (!f.exists) {
      this.there(f);
      if (f.cls.enumerated) for (const n of f.cls.enumerated) this.push(n);
      if (isNumber(f.name)) for (const n of f.cls.numbered ?? []) this.push(n);
      if (f.cls.single || !defined && (f.cls.kind !== 'object' || f.cls.late)) f.absent = true;
      for (const r of f.readers) this.push(r);
    }
    this.write(f, av);
    if (f.cls.added) this.write(f.cls.added, f.av);
  }

  run() {
    let steps = this.mergeAt = this.backAt = 0;
    while (this.work.length || this.crowds.length || this.renewing.size || this.withdrawn.length) {
      if (this.withdrawn.length && (steps >= this.backAt || !this.work.length)) { this.now = null; this.takeBack(); this.backAt = steps + (this.cloned >> 2); continue; }
      if (!this.work.length && !this.crowds.length) { this.now = null; this.renew(); continue; }
      if (this.crowds.length && (steps >= this.mergeAt || !this.work.length)) { this.now = null; this.mergeSites(); this.mergeAt = steps + (this.cloned >> 2); continue; }
      const n = this.work.pop();
      n.queued = false;
      const { c, i } = n;
      if (!c.reach[i.b.id] || c.dropped || c.cls?.retired) continue;
      steps++;
      // done after this
      if (i.op === 'const' || i.op === 'jmp') c.nodes[i.id] = null;
      this.now = n;
      c.suspects = null;
      const old = c.vals[i.id];
      if (this.secrets !== null) this.secrets.check(c, i);
      let av = i.op === 'const' ? this.constant(i) : this.eval(c, i);
      if (av === undefined || av === null) continue;
      if (this.assume && av instanceof AV) {
        // the first element of a list may be known and not be what the others are taken for: nothing tests for
        // the one or the other, and the guess would fail in the first round
        const likely = this.assume(c, i, av);
        if (likely !== av && V.covers(likely, old)) av = likely;
      }
      if (!(av instanceof AV)) {
        if (old !== av) { c.vals[i.id] = av; this.pushUsers(c, i); }
        continue;
      }
      av = join(old, av);
      if (av === old) continue;
      if (av.o.length > MANY) this.gather(av.o);
      if (++c.grows[i.id] > 3 && i.op === 'phi' || c.grows[i.id] > 40) av = V.widen(old, av);
      c.vals[i.id] = av;
      this.pushUsers(c, i);
    }
    this.now = null;
    for (const f of this.unused) if (!f.callers.size) f.retired = true;
    this.unused.clear();
    this.steps = (this.steps ?? 0) + steps;
  }

  addAbsent(keys) {
    for (const c of this.classes) if (c.key) for (const f of c.fields.values()) if (!f.absent && keys.has(c.key + '.' + f.name)) {
      f.absent = true;
      for (const n of [ ...f.readers, ...c.enumerated ?? [] ]) this.push(n);
    }
    for (const e of this.envs.values()) for (const [ b, slot ] of e.vars) if (keys.has('var ' + b.id)) this.write(slot, UNDEF);
  }

  settleAll() {
    if (this.ownLibrary) return this.run();
    for (;;) {
      this.run();
      const n = this.loosenings;
      this.checkLayouts();
      this.checkTouched();
      this.checkGenerators();
      this.checkUnsets();
      if (!this.work.length && n === this.loosenings) this.checkIterating();
      if (!this.work.length && n === this.loosenings) return;
    }
  }
  // values can mix typed objects with others, each operation has to handle both
  checkLayouts() {
    // once for each name of a class
    const asked = new Map(), reach = (x, key) => {
      if (!isTyped(x)) return;
      let l = asked.get(x);
      if (!l) asked.set(x, l = new Set());
      if (!l.has(key)) { l.add(key); this.reachable(x, key); }
    };
    for (const c of this.classes) if (isTyped(c) && c.accessors) for (const f of c.fields.values())
      if (f.accessor && (!isBot(f.av) || [ f.getter, f.setter ].some(s => s.av.f || !s.av.o.every(x => x.kind === 'func')))) { this.expose(c); break; }
    for (const c of this.classes) if (isTyped(c) && c.protoSlot) {
      const p = c.protoSlot.av;
      if (p.f || p.o.length !== 1) this.expose(c); else c.proto = p.o[0];
    }
    for (const c of new Set(this.clones.values())) {
      for (const i of c.suspects ??= (c.ssa.checked ??= c.ssa.instrs.filter(i => CHECKED.has(i.op) || i.op === 'rt' && /^super[gs]et$/.test(i.x.name) || goesOver(i))).filter(i => {
        if (!c.reach[i.b.id]) return false;
        const v = i.a.length ? c.vals[(goesOver(i) ?? i.a[0]).id] : null;
        if (i.op === 'in') return !v.sym && !constOf(v) && c.vals[i.a[1].id].o.some(isTyped);
        return c.nodes[i.id]?.makes || c.nodes[i.id]?.above || i.op === 'bin' && (i.x === '==' || i.x === '!=') || v instanceof AV && v.o.some(isTyped);
      })) {
        const over = goesOver(i), v = i.a.length ? c.vals[(over ?? i.a[0]).id] : null, n = c.nodes[i.id];
        if (n?.makes && !n.general && n.makes.some(x => x.loose && !x.realm)) { n.general = true; this.push(n); }
        if (n?.above && !n.general) for (const x of n.above) if (isTyped(x) && x.proto && !x.proto.single && !this.link(x, x.proto)) { this.now = n; this.expose(x); }
        if (i.op === 'in') {
          this.now = this.node(c, i);
          for (const x of c.vals[i.a[1].id].o) if (isTyped(x) && !(x.kind === 'array' && this.numbers(v)) && !this.searched(x, v)) this.expose(x);
          continue;
        }
        if (i.op === 'bin') {
          if (i.x !== '==' && i.x !== '!=') continue;
          const w = c.vals[i.a[1].id];
          this.now = this.node(c, i);
          for (const [ x, y ] of [ [ v, w ], [ w, v ] ]) if (x.f & (NUM | BOOL | S | BIG | SYM)) for (const o of y.o) if (known(o)) this.loosen(o);
          continue;
        }
        if (!(v instanceof AV) || !v.o.some(isTyped)) continue;
        this.now = this.node(c, i);
        if (over) { for (const x of v.o) reach(x, this.ITERATOR); continue; }
        switch (i.op) {
          case 'getprop': for (const x of v.o) reach(x, i.x); break;
          case 'callm': for (const x of v.o) reach(x, i.x.key); break;
          case 'rt': {
            const k = constOf(c.vals[i.a[2].id]), sets = i.x.name === 'superset';
            if (sets && n.sets !== 'call') break;
            for (const x of v.o) if (isTyped(x) && x.proto) {
              if (!x.proto.single && !this.link(x, x.proto)) this.expose(x);
              if (sets) this.settable(x.proto, String(k.v)); else if (k) reach(x.proto, String(k.v));
            }
            break;
          }
          case 'getelem': {
            const k = c.vals[i.a[1].id];
            for (const x of v.o) {
              if (!isTyped(x) || x.kind === 'array') continue;
              if (this.keyStrings(V.without(k, NUM | NZ)) === null) {
                let p = x;
                while (p.proto && isTyped(p.proto)) p = p.proto;
                if (!this.readable(x) || p.proto && !p.proto.single || !this.link(x, p)) this.expose(x);
                continue;
              }
              for (const s of this.indexes(x, k) ?? []) reach(x, s);
              for (const s of this.keyStrings(V.without(k, NUM | NZ)) ?? []) reach(x, s);
            }
            break;
          }
          case 'setelem': {
            const k = c.vals[i.a[1].id];
            for (const x of v.o) if (isTyped(x) && x.kind !== 'array' && this.keyStrings(k) === null && !this.named(x)) this.expose(x);
            break;
          }
          case 'setprop': for (const x of v.o) if (isTyped(x)) if (x.kind === 'func' && i.x === 'length') this.expose(x); else this.settable(x, i.x); break;
          case 'delete': {
            const k = c.vals[i.a[1].id], key = k.sym ? symbolName(k.sym) : constOf(k) ? String(constOf(k).v) : null;
            for (const x of v.o) if (isTyped(x) && (this.field(x, key).accessor || this.wild(x, key))) this.expose(x);
            break;
          }
          case 'new': for (const x of v.o) if (isTyped(x) && x.fn?.constructs && !isTyped(this.constructed(x, c, i))) this.expose(x); break;
          case 'instanceof': {
            const f = c.vals[i.a[1].id];
            for (const x of v.o) if (isTyped(x)) {
              const r = this.isInstance(x, f);
              if (r === null || r === SOME && !f.o.every(y => this.link(x, this.read(this.field(y, 'prototype')).o[0]))) this.expose(x);
            }
            break;
          }
          case 'toprim': for (const x of v.o) if (isTyped(x)) {
            for (const m of [ 'toString', 'valueOf' ]) { const f = this.lookup(x, m); if (!V.isStatic(f) || f.f || this.toPrim(c, i, x, i.x).f & O) this.loosen(x); }
            break;
          }
        }
      }
    }
    for (const x of this.converted) if (isTyped(x)) for (const m of [ 'toString', 'valueOf' ]) { const f = this.lookup(x, m); if (!V.isStatic(f) || f.f) this.loosen(x); }
    for (const c of this.classes) if (c.kind === 'array' && !c.realm && !c.leaked && c.insts.some(x => x.props.size)) if (c.insts.some(x => x.props.has('constructor'))) this.loosen(c); else if (isTyped(c)) this.expose(c);
    // the language's method is there until it has its own
    for (const c of this.classes) if (isTyped(c) && c.proto && c.kind !== 'array') for (const f of c.fields.values())
      if (f.exists && f.absent && !f.accessor) { const d = this.find(c, c.proto, f.name); if (!V.isStatic(d) || !c.late && d.o.some(x => x.realm)) { this.expose(c); break; } }
    const { ArrayPrototype, ObjectPrototype } = this.realm;
    if ([ ArrayPrototype, ObjectPrototype ].some(o => this.clsOf(o).anyName || [ ...o.props.keys() ].some(k => /^\d+$/.test(k)) || this.clsOf(o).digits?.some(f => f.exists)) || this.lookup(this.clsOf(ArrayPrototype), 'join').o.some(x => x.native !== 'Array.prototype.join'))
      for (const c of this.classes) if (c.kind === 'array' && !c.realm) this.loosen(c);
    for (const c of this.classes) if (isTyped(c) && c.listed && (c.extra && !isBot(c.extra.av) || [ ...c.fields.values() ].some(f => f.exists && f.absent && f.listed && !isPrivate(f.name) && !isSymbolName(f.name)))) this.expose(c);
    for (const x of this.targets) if (isTyped(x)) if (!settled(this, x)) this.expose(x); else if (later(x).length) this.throws('TypeError');
    checkPairs(this);
    this.now = null;
  }
  // finds the prototype at runtime, false when it can't. what a general object inherits from isn't kept in a field
  link(x, to) {
    for (let p = x; p !== to; p = p.proto) if (!p.proto || !isTyped(p) && (p.protoSlot || !p.proto.single) || !p.proto.single && !p.ctor && !p.late && !p.heir && !p.single) return false;
    for (let p = x; p !== to; p = p.proto) if (!p.proto.single) p.linked = true;
    return true;
  }
  reachable(x, key) {
    if (!isTyped(x) || key === 'length' && x.kind === 'array') return;
    const av = this.lookup(x, key);
    if (V.isStatic(av)) return;
    for (let p = x, first = true; p; p = p.proto, first = false) {
      const f = this.field(p, key);
      if (!f.exists) continue;
      if (f.accessor) { if (p.realm || !first && !p.single && !this.link(x, p)) this.expose(x); return; }
      if (!first && !p.single && !this.link(x, p)) return this.expose(x);
      if (!f.absent) return;
      // what is above it, for objects that do not have it yet
      if (p.proto && !V.isStatic(this.find(x, p.proto, key))) this.expose(x);
      return;
    }
  }

  settable(x, key) {
    for (let p = x; p && isTyped(p); p = p.proto) {
      const f = this.field(p, key);
      if (f.accessor) { if (p !== x && !p.single && !V.isStatic(f.setter.av) && !this.link(x, p)) this.expose(x); return; }
      if (f.exists && !f.absent) return;
    }
  }

  constant(i) { return i.x === HOLE ? UNDEF : i.x === UNSET ? V.UNSET : constAV(i.x); }
  eval(c, i) {
    const val = n => c.vals[i.a[n].id];
    if (c.fn.library) {
      if (LIBRARY.has(i.op)) return i.t ? knownAs(i.t) : this.libraryOp(c, i);
      if (i.t && (i.op === 'param' || i.op === 'this' || i.op === 'phi' || i.op === 'refine' || i.op === 'toprim')) return knownAs(i.t);
    }
    switch (i.op) {
      case 'phi': {
        let r = BOT;
        const e = c.edges, { first } = i.b;
        for (let n = 0; n < i.a.length; n++) if (e[first + n]) {
          const v = val(n);
          if (!(v instanceof AV)) return v;
          r = join(r, v);
        }
        return r;
      }
      case 'jmp': this.edge(c, i.b, i.b.succs[0]); return;
      case 'br': {
        const v = val(0);
        if (V.mayTrue(v)) this.edge(c, i.b, i.b.succs[0]);
        if (V.mayFalse(v)) this.edge(c, i.b, i.b.succs[1]);
        return;
      }
      case 'trypush':
        // calls can always run out of stack
        this.throws('RangeError');
        this.throws('TypeError');
        for (const s of i.b.succs) this.edge(c, i.b, s);
        return;
      case 'trypop': return;
      case 'ret': this.write(c.ret, val(0)); return;
      case 'throw':
        // printed when nobody catches it
        for (const x of val(0).o) if (isTyped(x)) {
          (this.uncaught ??= new Set()).add(x);
          x.strung = true;
          this.toPrim(c, i, x, 'string');
        }
        this.write(this.thrownBy({ c, i }), val(0));
        return;
      case 'catch': return join(this.read(this.thrown), this.read(this.caughtBy(c, i.x)));

      case 'param': {
        if (i.x >= c.args.length) return UNDEF;
        return this.read(c.args[+i.x]);
      }
      case 'this': return this.read(c.thisv);
      case 'self': return this.read(c.self);
      case 'newtarget': return this.read(c.newt);
      // null is given to functions made by bind to learn whether the first argument is an instance
      case 'asks': return isBot(val(0)) ? BOT : !(val(0).f & N) || isBot(this.read(this.instances)) ? V.FALSE : BOOLEAN;
      case 'arguments': {
        if (c.argc !== null || c.any) return V.ARGUMENTS;
        const cls = this.arrayAt(c.fn.node, 'arguments');
        this.write(cls.elem, this.read(c.all));
        return objOf(cls);
      }
      case 'tdz': {
        const v = val(0);
        if (v.f & TDZ && i.x !== null) this.throws('ReferenceError');
        return V.without(v, TDZ);
      }
      case 'env': return i.x ? this.envOf(i.x) : c.env;
      case 'envof': return val(0).o.reduce((e, o) => o.fn === i.x ? this.unify(e ?? o.env, o.env) : e, null);
      case 'newenv': {
        if (val(0) === BOT && i.a[0].op !== 'env') return;
        const p = this.rootEnv(val(0)), key = `${i.x.id} ${p?.id} ${c.id}`;
        const own = c.general?.vals[i.id] ?? c.vals[i.id];
        if (own instanceof EnvD) {
          if (!this.frozen && own.parent && p && this.rootEnv(own.parent) !== p) this.unify(own.parent, p);
          return this.rootEnv(own);
        }
        let e = this.envs.get(key);
        if (!e) {
          this.envs.set(key, e = new EnvD(this.nextId++, i.x, p, null));
          this.newEnvs.push(e);
        }
        e.maker ??= c;
        return e;
      }
      case 'copyenv': return val(0);
      case 'makeenv': {
        const e = val(0);
        if (e !== BOT) i.x.env.forEach((b, n) => { if (i.a[n + 2] !== c.ssa.unset) this.write(this.varSlot(e, b), val(n + 2)); });
        return e;
      }
      case 'getvar': return val(0) === BOT ? BOT : this.again(c, i, this.read(this.varSlot(val(0), i.x)));
      case 'setvar': if (val(0) !== BOT) this.write(this.varSlot(val(0), i.x), val(1)); return;
      case 'getmem': {
        this.read(this.memSlot(c, i.x));
        c.ssa.sees ??= reaching(c.ssa);
        return c.ssa.sees.get(i).reduce((r, w) => c.reach[w.b.id] ? join(r, c.vals[w.a[0].id]) : r, BOT);
      }
      case 'setmem':
        this.write(this.memSlot(c, i.x), val(0));
        c.ssa.sees ??= reaching(c.ssa);
        i.seen ??= c.ssa.instrs.filter(x => x.op === 'getmem' && c.ssa.sees.get(x).includes(i));
        for (const x of i.seen) this.push(this.node(c, x));
        return;
      case 'closure': {
        const e = val(0);
        if (e === BOT) return BOT;
        const env = this.rootEnv(e);
        return objOf(this.keyed(`fn ${i.x.id} ${env?.id}`, () => {
          const f = this.newCls('func', this.clsOf(this.realm[kindOf(i.x) + 'Prototype']), 'func_' + i.x.name);
          f.fn = i.x;
          f.env = e instanceof EnvD ? e : null;
          f.ctx = this.context(c);
          f.alloc = true;
          return f;
        }));
      }
      case 'global': {
        const name = i.x.name ?? i.x;
        const g = this.realm.globals, gc = this.clsOf(this.realm.global);
        const f = this.field(gc, name), v = this.read(f);
        if (f.accessor) { this.unknown(); return ANY; }
        if (g.has(name)) {
          const own = join(this.avOf(g.get(name)), f.exists ? v : BOT);
          if (this.keepsGlobal(name)) return own;
          this.throws('ReferenceError');
          return i.x.typeof ? join(own, UNDEF) : own;
        }
        const named = this.read(this.nameSlot(name));
        // the global object inherits like any other
        const above = this.field(this.clsOf(this.realm.ObjectPrototype), name);
        this.read(above);
        const inherited = above.exists || name === '__proto__';
        if (f.exists && !gc.leaked && isBot(named) && !inherited) { this.asking(gc); this.throws('ReferenceError'); return i.x.typeof ? join(v, UNDEF) : v; }
        if (this.realm.lacks(name)) return ANY;
        if (inherited) {
          this.throws('ReferenceError');
          if (above.accessor) { this.unknown(); return ANY; }
          const own = this.lookup(gc, name, c, i);
          return f.exists ? join(own, this.lookup(this.clsOf(this.realm.ObjectPrototype), name, c, i)) : own;
        }
        if (f.exists || gc.loose || !isBot(named)) {
          this.throws('ReferenceError');
          return isBot(named) ? join(v, UNDEF) : join(join(v, named), ANY);
        }
        if (i.x.typeof) return UNDEF;
        this.throws('ReferenceError');
        return BOT;
      }

      case 'un': {
        const v = val(0);
        if (isBot(v)) return BOT;
        if (i.x === '!') {
          const t = V.mayTrue(v), f = V.mayFalse(v);
          return t && f ? BOOLEAN : t ? V.FALSE : V.TRUE;
        }
        const n = V.toNumber(v);
        if (i.x === '+') return i.steps && v.f & BIG && this.root.bigints && this.bigs(v) ? join(n, V.withFlags(v, BIG, [])) : n;
        const big = !(v.f & BIG) || !this.bigs(v) ? BOT : i.x === '-' ? V.bigArith('-', constAV(0n), v) : V.bigArith('-', constAV(-1n), v);
        if (big !== BOT) return isBot(n) ? big : join(big, V.NUMBER);
        if (i.x === '~') return V.arith('^', n, constAV(-1));
        const k = constOf(n);
        if (k) return constAV(-k.v);
        if (!(n.f & (I | D))) return n;
        return new AV(n.f | (n.lo <= 0 && n.hi >= 0 ? NZ : 0), -n.hi, -n.lo);
      }
      case 'typeof': {
        const v = val(0), out = [];
        if (v.f & U) out.push('undefined');
        if (v.f & (N | ARGS)) out.push('object');
        if (v.f & BOOL) out.push('boolean');
        if (v.f & NUM) out.push('number');
        if (v.f & S) out.push('string');
        if (v.f & BIG && this.bigs(v)) out.push('bigint');
        if (v.f & SYM) out.push('symbol');
        if (v.f & O) out.push('object', 'function');
        for (const o of v.o) out.push(o.kind === 'func' || o.kind === 'native' || o.callable ? 'function' : 'object');
        return out.length ? V.strings(out) : BOT;
      }
      case 'toprim': {
        const v = val(0);
        if (v.f & O) this.unknown();
        if (v.o.length === 0) return v.f & O ? PRIMITIVE : v;
        for (const u of c.ssa.wakes?.get(i) ?? EMPTY) this.push(this.node(c, u));
        let r = v.f & O ? PRIMITIVE : V.withFlags(v, -1, []);
        if (this.assume && v.f) return r;
        for (const o of v.o) r = join(r, this.toPrim(c, i, o, i.x));
        return r;
      }
      case 'bin': return i.x === '/' && c.ssa.exact?.has(i) && this.quotient(c, i, val(0), val(1)) || (i.steps && val(0).f & BIG ? join(V.bigArith(i.x, val(0), constAV(val(1).lo < 0 ? -1n : 1n)), this.binary(i.x, V.without(val(0), BIG), val(1))) : this.binary(i.x, val(0), val(1)));
      case 'instanceof': {
        const v = val(0), f = val(1);
        if (isBot(v) || isBot(f)) return BOT;
        this.answers(f);
        if (this.decides(f) || f.f & O && this.customizes(f, 'hasInstance')) {
          this.sees();
          for (const x of [ ...v.o, ...f.o ]) if (!x.realm) this.expose(x);
          if (f.f & O) this.callUnknown([ v ]);
          for (const x of f.o) if (this.has(x, this.HAS_INSTANCE)) this.callBack(this.lookup(x, this.HAS_INSTANCE), objOf(x, x.single), [ v ]); else this.lookup(x, 'prototype', c, i);
          this.throws('TypeError');
          return BOOLEAN;
        }
        if (f.f || f.o.some(x => x.kind !== 'func' && x.kind !== 'native' || x.kind === 'func' && (this.read(this.field(x, 'prototype')).f & ~O || this.field(x, 'prototype').absent || isBot(this.field(x, 'prototype').av)))) this.throws('TypeError');
        let t = (v.f & O) !== 0, no = v.f !== 0;
        for (const o of v.o) {
          const r = this.isInstance(o, f);
          if (r !== false) t = true;
          if (r !== true) no = true;
        }
        return t && no ? BOOLEAN : t ? V.TRUE : V.FALSE;
      }
      case 'answer': i.x(); return null;
      case 'refine': return this.refined(c, i, val(0));

      case 'getprop': return this.isUnset(c, i) ? this.inherited(c.custom, i.x, c, i) : this.again(c, i, this.getProp(c, i, this.recv(val(0), i), i.x));
      case 'setprop': this.setProp(c, i, this.recv(val(0), i), i.x, val(1)); return;
      case 'getelem': case 'setelem': if (this.watched && !constOf(val(1)) && val(0).o.includes(this.watched)) throw SHARED;
        if (val(1).sym) {
          const o = this.recv(val(0), i), k = symbolName(val(1).sym);
          if (i.op === 'getelem') return this.getProp(c, i, o, k);
          this.setProp(c, i, o, k, val(2));
          return;
        }
        if (i.op === 'getelem') {
          const o = this.recv(val(0), i, val(1));
          return this.again(c, i, this.ownElem(c, i, o, val(1)) ?? this.getElem(c, i, o, val(1), i.x === 'sure'));
        }
        {
          const o = this.recv(val(0), i, val(1)), from = this.sameKey(c, i);
          // text that is appended to only grows in general arrays, arguments past the end don't change the length
          if (val(2).f & S && addsTo(i) || isOwnList(i.a[0])) for (const x of o.o) if (x.kind === 'array') this.expose(x);
          if (from) this.copyNames(c, i, o, val(1), from); else this.setElem(c, i, o, val(1), val(2));
        }
        return;
      case 'delete': {
        const o = val(0), k = val(1);
        if (isBot(o) || isBot(k)) return BOT;
        const key = k.sym ? symbolName(k.sym) : constOf(k) ? String(constOf(k).v) : null;
        this.escape(k);
        if (o.f & O) { this.unknown(); if (key !== null) { this.gone(this.global, key); this.overlay(key, UNDEF); } }
        if (o.f & O || o.o.some(x => !known(x))) this.renamesFn(o, k);
        if (o.f & (NIL | S) || o.o.some(x => x.kind !== 'object' || !known(x) || x.loose)) this.throws('TypeError');
        for (const x of o.o) if (known(x)) {
          this.asking(x);
          if (this.field(x, key ?? '').fixed) { this.expose(x); this.throws('TypeError'); }
          // reads as undefined in a layout, enough for most programs
          if (x.kind !== 'object' || !named(key)) this.expose(x);
          if (x.kind === 'func') for (const n of [ 'name', 'length' ]) if (key === null || key === n) this.redefined(x, n, constAV(n === 'name' ? '' : 0));
          if (x.kind === 'array') this.write(x.elem, UNDEF);
          this.removed(x, key);
          for (const f of x.fields.values()) if (f.exists) this.maybeGone(f);
        } else {
          this.escape(objOf(x));
          if (key === this.ITERATOR && x === this.clsOf(this.realm.ArrayPrototype) && !this.noIterator) { this.noIterator = true; for (const n of this.implicit.readers) this.push(n); }
          this.removes(x, key);
        }
        return BOOLEAN;
      }
      case 'in': {
        const k = val(0), o = val(1);
        if (isBot(k) || isBot(o)) return BOT;
        const s = k.sym || constOf(k), key = this.nameIn(k);
        let yes = (o.f & O) !== 0, no = yes;
        if (o.f & ~O) this.throws('TypeError');
        for (const x of o.o) {
          if (x.kind === 'array' && isTyped(x) && this.numbers(k) && o.o.every(y => y.kind === 'array') && (!(k.f & ~(I | NZ)) && k.lo >= 0 && k.hi < 2 ** 32 - 1 || isBot(this.read(x.extra)))) { yes = no = true; continue; }
          const r = key !== null ? this.contains(x, key) : null;
          if (r === null && isTyped(x) && (s || !this.searched(x, this.keyOf(c, i, k)))) this.expose(x);
          if (r !== false) yes = true;
          if (r !== true) no = true;
        }
        this.escape(k);
        return yes && no ? BOOLEAN : yes ? V.TRUE : no ? V.FALSE : BOT;
      }
      case 'object': {
        const cls = this.siteCls('object', i.x.node, this.realm.ObjectPrototype);
        cls.keys ??= i.x.keys;
        if (c.cls?.iter?.by === c.cls) (cls.iter = c.cls.iter).cls = cls;
        let n = 0;
        for (const k of i.x.keys) {
          const f = this.field(cls, k);
          if (!f.exists) { this.there(f); for (const r of f.readers) this.push(r); }
          this.write(f, val(n++));
        }
        return objOf(cls);
      }
      case 'array': {
        const cls = this.arrayAt(i.x);
        if (i.a.length > 8 || !i.a.length || i.a.some(x => x.x === HOLE)) this.mix(cls);
        this.madeOf(cls, i.a.map((x, n) => x.x === HOLE ? UNDEF : val(n)));
        // only general arrays know a hole from undefined
        if (i.a.some(x => x.x === HOLE)) { cls.holed = true; this.loosen(cls); }
        return objOf(cls);
      }
      case 'regexp': {
        const cls = this.siteCls('regexp', i.x, this.realm.RegExpPrototype);
        cls.source = i.x.regex.pattern;
        cls.flags = [ ...i.x.regex.flags ].sort().join('');
        if (!canMatch(cls.source, cls.flags) || this.root.matches) this.expose(cls);
        const f = this.field(cls, 'lastIndex');
        this.there(f);
        this.write(f, constAV(0));
        return objOf(cls);
      }
      case 'forinkeys': {
        const v = val(0), cls = this.arrayAt(i.x, 'keys');
        if (v.f & O) this.write(cls.elem, STRING);
        if (v.f & S) this.write(cls.elem, V.textOf(V.DIGITS));
        for (const p of this.primitiveProto(v.f)) for (const k of this.keysOf(p) ?? [ null ]) this.write(cls.elem, k === null ? STRING : constAV(k));
        for (const o of v.o) {
          if (o.kind !== 'array' && o.kind !== 'object') this.expose(o);
          (o.enumerated ??= new Set()).add(this.now);
          const named = o.kind === 'array' && !o.loose && (o.match || !isBot(this.read(o.extra)) || [ ...o.fields.values() ].some(f => f.exists && f.listed && !isPrivate(f.name) && !isSymbolName(f.name)));
          if (o.loose || o.kind === 'array') { this.write(cls.elem, this.namesIn(objOf(o), false)); if (!o.loose && (named || this.keysOf(o.proto)?.length !== 0)) this.expose(o); continue; }
          const keys = this.keysOf(o);
          if (o === this.global) for (const k of ENUMERATED) this.write(cls.elem, constAV(k));
          if (keys) for (const k of keys) this.write(cls.elem, constAV(k));
            else { this.loosen(o); this.write(cls.elem, STRING); }
        }
        return objOf(cls);
      }
      case 'forinhas': {
        const v = val(0);
        if (isBot(v) || isBot(val(1))) return BOT;
        for (const o of v.o) (o.enumerated ??= new Set()).add(this.now);
        return v.f & O || v.o.some(o => o.loose || o.kind !== 'object') ? BOOLEAN : V.TRUE;
      }
      case 'rt': return this.helper(c, i, i.a.map(x => c.vals[x.id]));
      case 'intrinsic': {
        const list = i.a.map((_, n) => val(n));
        if (list.some(isBot)) return BOT;
        const own = found(i.x.path);
        if (own) return i.x.path === 'regex.group' && takesPart(list[0], constOf(list[2]).v) ? STRING : own;
        if (!/^fast/.test(i.x.path)) for (const v of list) this.escape(v);
        const r = i.t ? knownAs(i.t) : this.libraryOp(c, i);
        if (r.f & O) this.unknown();
        return r;
      }
      case 'rawc':
        for (const x of i.a) this.escape(c.vals[x.id]);
        this.unknown();
        for (const x of i.uses) this.push(this.node(c, x));
        return UNDEF;

      case 'class': {
        const f = val(0);
        if (isBot(f)) return BOT;
        if (i.a.length === 1) return f;
        const sup = val(1);
        if (isBot(sup)) return BOT;
        for (const x of f.o) {
          // the same code extends a class it made itself
          const again = this.loops(x, sup.o);
          if (again) { this.loosen(x); this.escape(sup); }
          const p = this.protoOf(x);
          x.protoSlot ??= new Slot('super');
          p.protoSlot ??= new Slot('super.prototype');
          for (const y of [ x, p ]) if (y.leaked) this.looseSlot(y.protoSlot, true); else if (y.loose) this.exposeSlot(y.protoSlot, true);
          let unknown = again || (sup.f & O) !== 0;
          if (!again) {
            if (sup.f & N) { this.write(x.protoSlot, this.avOf(this.realm.FunctionPrototype)); this.write(p.protoSlot, NULL); }
            if (sup.f & ~(O | N)) this.throws('TypeError');
            for (const s of sup.o) {
              const q = this.lookup(s, 'prototype');
              // one class can be many made by the same code, what it extends can be another of those
              if (this.loops(x, [ s ]) || this.loops(p, q.o)) { unknown = true; continue; }
              this.write(x.protoSlot, objOf(s, s.single));
              this.write(p.protoSlot, q.f & (ANY.f & ~(O | N)) && !q.o.length ? OBJECT : V.withFlags(q, O | N));
            }
          }
          if (unknown && !(x.protoSlot.av.f & O)) {
            this.write(x.protoSlot, OBJECT);
            this.write(p.protoSlot, OBJECT);
            for (const y of this.classes) if (y.loose && this.fromUnknown(y)) this.loosen(y);
          }
        }
        return f;
      }
      case 'protoof': {
        let r = BOT;
        for (const x of val(0).o) r = join(r, objOf(this.protoOf(x)));
        return r;
      }
      case 'defprop': this.define(val(0), i.x, val(1), true); return;
      case 'defmethod': this.method(val(0), i.x, val(1)); return;

      case 'await': {
        const v = val(0);
        let r = V.withFlags(v, ~O, []);
        if (v.f & O) { this.unknown(); r = ANY; }
        for (const o of v.o) r = join(r, this.awaited(o));
        this.write(this.thrownBy({ c, i }), i.x === 'top' || c.fn.program ? join(this.whys(v), this.read(this.idle)) : this.whys(v));
        return r;
      }
      case 'yield': case 'yieldstar': {
        const over = i.op === 'yieldstar';
        if (over && this.yieldsEach(c, i, val(0))) return BOT;
        const v = over && !c.fn.async && this.opens(c, i, val(0))?.av || val(0), [ g ] = this.result(c).o, from = over && !v.f && v.o.every(x => x.sent && !x.leaked) ? v.o : null;
        if (isBot(v)) return BOT;
        if (!g || g.leaked || over && !from) {
          this.escape(v);
          this.unknown();
          // the results of others are passed on as they are
          if (g) this.loosen(g);
          return ANY;
        }
        this.asking(g);
        if (!from) {
          this.write(g.gives, v);
          if (i.x === 'each') this.throws('TypeError');
          return i.x === 'each' ? UNDEF : join(UNDEF, this.read(g.sent));
        }
        let r = BOT;
        for (const x of from) {
          this.resumes(x);
          this.write(g.gives, this.read(x.gives));
          this.write(x.sent, this.read(g.sent));
          r = join(r, this.read(x.ends));
        }
        return r;
      }
      case 'genstart': return;

      case 'call': {
        const f = val(0), args = i.a.slice(2).map(x => c.vals[x.id]), lits = i.a.slice(2).map(litOf);
        if (isBot(f)) return BOT;
        if (this.readUnder(i, val(1)) === null || this.callsAny(f)) return this.invoke(c, i, f, val(1), args, lits);
        if (f.f) this.throws('TypeError');
        return f.o.reduce((r, x) => join(r, this.invoke(c, i, objOf(x, x.single), this.calledOn(i, x, val(1)), args, lits)), BOT);
      }
      case 'callspread': {
        const f = val(0), thisv = val(1), l = this.passed(c, i);
        if (isBot(f) || isBot(thisv) || !l) return BOT;
        return l.of ? this.callMany(c, i, f, thisv, l) : this.invoke(c, i, f, thisv, l.args, l.lits);
      }
      case 'callm': {
        let o = this.recv(val(0), i);
        if (isBot(o)) return BOT;
        const args = i.a.slice(1).map(x => c.vals[x.id]);
        if (args.some(isBot)) return BOT;
        let r = BOT;
        if (i.x.key === 'next' && this.mixes(o)) return BOT;
        if (i.x.key === 'next' && args.length < 2 && !(o.f & ~NIL) && o.o.length && o.o.every(x => x.gives && !x.leaked && (x.sent || !args.length)) && this.plainIterators()) {
          this.node(c, i).outside = true;
          const x = this.siteCls('object', i.x.node, this.realm.ObjectPrototype, 'step');
          this.expose(x);
          this.writeField(this.field(x, 'value'), o.o.reduce((r, y) => join(join(r, this.read(y.gives)), y.ends ? this.read(y.ends) : BOT), UNDEF), true);
          this.writeField(this.field(x, 'done'), BOOLEAN, true);
          for (const y of o.o) { this.resumes(y); if (args.length) this.write(y.sent, args[0]); }
          return objOf(x);
        }
        if (this.walks(c, i, o)) {
          if (o.f) this.throws('TypeError');
          return iterator(this, i, o.o.reduce((r, x) => join(r, this.stepped(x, i.x.key, i.x.node)), BOT));
        }
        if (this.takesAll(c, i, o, args[0])) {
          const cls = this.arrayAt(i.x.node, 'from');
          this.write(cls.elem, this.iterated(args[0]));
          return objOf(cls);
        }
        if (this.given.has(i.x.key) && general(o)) this.giveOut(i.x.key, null, this.realm.global);
        o = this.callees(o, i.x.key).av;
        let known = o;
        if (o.f & O) {
          this.findsMover(i.x.key);
          const text = this.onText(c, i, o, args);
          if (text?.only) r = text.r; else {
            const own = methodOfAny(this, c, i, i.x.key, args);
            if (!this.frozen) this.node(c, i).byName = own !== null;
            r = own ?? this.callUnknown(args);
            if (text) r = join(r, text.r);
          }
          this.throws('TypeError');
          for (const x of o.o) if (!isTyped(x)) r = join(r, this.methodOf(c, i, this.lookup(x, i.x.key, c, i), objOf(x, x.single), args, i.x.key));
          known = V.withFlags(o, 0, o.o.filter(isTyped));
        }
        let list = this.methods(c, known, i.x.key, i);
        // the fast version of a function calls what the general one does
        if (this.mixedMethods(list) || this.leaves(c, i, o)) {
          this.giveOut(i.x.key);
          const rest = list.filter(([ v ]) => !v.o.length || !isTyped(v.o[0])), all = rest.map(([ recv, f ]) => this.methodOf(c, i, f, recv, args, i.x.key));
          this.node(c, i).outside = true;
          r = all.reduce((x, y) => join(x, y), r);
          list = list.filter(x => !rest.includes(x));
        }
        // only the native apply takes arguments without an object. what others do to an array has to be seen
        if (args[1]?.f === ARGS && (list.some(([ , f ]) => f.o.some(x => x.native !== 'Function.prototype.apply')) || c.fn.rest !== null && general(o) && !this.onlyLanguage('apply', /\.apply$/)) ||
          args[0]?.f === ARGS && (o.f & ~NIL || o.o.some(x => x.native !== SLICE) || list.some(([ , f ]) => f.f || f.o.some(x => x.native !== 'Function.prototype.call')))) return this.needsList(c);
        for (const [ recv, f ] of list) r = join(r, this.invoke(c, i, f, recv, args, i.a.slice(1).map(litOf)));
        return o.f & O || o.o.some(x => x.leaked && x.kind === 'array') ? join(r, this.overSome(c, i, i.x.key, o, args)) : r;
      }
      case 'new': {
        const f = val(0);
        if (isBot(f)) return BOT;
        const args = i.a.slice(1).map(x => c.vals[x.id]);
        if (args.some(isBot)) return BOT;
        return this.construct(c, i, f, args, i.a.slice(1).map(litOf));
      }
      case 'newspread': {
        const f = val(0), l = this.passed(c, i);
        if (isBot(f) || !l) return BOT;
        for (const x of f.o) this.asking(x);
        return this.construct(c, i, f, l.args, l.lits, l.of);
      }
      case 'super': case 'superspread': {
        const parent = val(0), l = i.op === 'superspread' ? this.passed(c, i) : superArgs(c, i);
        if (isBot(parent) || !l || l.args.some(isBot)) return BOT;
        const { args } = l, made = V.withFlags(this.read(c.thisv), O), leak = () => { for (const x of made.o) this.loosen(x); };
        let r = BOT;
        if (this.callsAny(parent, 1)) { this.escape(parent); this.callUnknown(args); leak(); r = made; }
        if (parent.f & ~O) this.throws('TypeError');
        for (const x of parent.o) {
          if (ERRORS.includes(x.native) && made.o.length && !(made.f & O) && made.o.every(known)) {
            const cause = fails(this, args);
            for (const y of made.o) {
              for (const k of [ 'message', 'stack' ]) this.writeField(this.field(y, k), STRING);
              if (args.length > 1) this.writeField(this.field(y, 'cause'), cause);
              this.expose(y);
            }
            r = join(r, made);
            continue;
          }
          if (x.kind === 'native') { this.callUnknown(args); leak(); r = join(r, made); continue; }
          if (x.kind !== 'func' || !x.fn.constructs) { this.throws('TypeError'); continue; }
          const own = l.of?.(x.fn) ?? l, ret = this.invoke(c, i, objOf(x, x.single), made, own.args, own.lits, this.read(c.newt), l.of ? null : own.args.length);
          if (ret.f & ~O) r = join(r, made);
          // it can have its fields already, derived constructors handle that themselves
          if (x.fn.kind !== 'derived') for (const y of ret.o) this.expose(y);
          if (ret.o.length || ret.f & O) { r = join(r, V.withFlags(ret, O)); c.adopts = true; }
        }
        return r;
      }
    }
    throw new Error('op ' + i.op);
  }

  // what is left of v, a value a condition says something about
  refined(c, i, v) {
    const val = n => c.vals[i.a[n].id];
    if (i.x === 'index') return V.int(0, Math.min(this.read(this.lengths).hi, 2 ** 31 - 1) - 1);
    if (i.x === 'own') { const n = c.nodes[i.a[1].id]; return isBot(val(1)) ? BOT : n ? V.withFlags(v, 0, n.own) : v; }
    if (i.x === 'object') return V.withFlags(v, O, v.o);
    if (i.x === 'instanceof' || i.x === '!instanceof') {
      const f = val(1);
      if (isBot(f)) return BOT;
      if (this.decides(f)) return v;
      const keep = v.o.filter(o => this.isInstance(o, f) !== (i.x !== 'instanceof'));
      return V.withFlags(v, i.x !== 'instanceof' ? -1 : v.f & O && this.keeps(f) ? 0 : O, keep.length === v.o.length ? v.o : keep);
    }
    if (i.a.length > 1 && isBot(val(1))) return BOT;
    let r;
    if (i.x.of !== undefined) r = this.owners(v, i.x, i.a.length > 1 ? val(1) : null);
    else if (i.x.in !== undefined) r = this.having(v, i.x.in, val(1), i.a.length > 2 ? val(2) : null);
    else if (i.x.yes !== undefined) {
      let by = val(1);
      if (i.x.key !== null) by = by.f & ~NIL ? ANY : by.o.reduce((r, o) => join(r, this.lookup(o, i.x.key)), BOT);
      r = by.f & O || !by.o.length ? v : by.o.reduce((r, o) => join(r, passing(this, o, i.x, told(o, i.x, v))), BOT);
      for (const x of v.o) if (x.kind === 'object' && !x.leaked && !r.o.includes(x)) this.asking(x);
    } else {
      const how = i.x.startsWith('after ') ? after(c, i) : i.x, by = i.a.length > 1 ? val(1) : null;
      if (by && v.f & O) for (const x of by.o) if (!x.leaked && !x.realm) this.asking(x);
      r = how === null ? v : V.refine(how, v, by);
    }
    if (r.s?.length > 1 && !v.s) for (const x of r.s) this.built.add(x);
    return r;
  }

  // what a read can still give after what was said about it before
  again(c, i, v) { return c.ssa.again !== null && c.ssa.again.has(i) ? reread(this, c, i, v) : v; }

  // the fast version assumes an object, or a string when only those have the method
  recv(v, i, k) { return this.assume ? this.likely(v, i, k) : v; }
  likely(v, i, k) {
    if (!v.o.length || v.f & O || v.o.some(x => x.loose && !x.realm)) return v;
    const method = (i.op === 'callm' ? i : i.op === 'rt' ? i.x.call : null)?.x.key ?? null;
    // as likely as the others
    if (i.x === 'length' && v.f & S) return v;
    if (method && v.f & S && v.o.every(x => !this.lookup(x, method).o.length)) return V.withFlags(v, S, []);
    let list = v.o;
    if (k) { if (k.f & NUM) list = v.o.filter(x => x.kind === 'array'); }
      else if (method) list = v.o.filter(x => this.lookup(x, method).o.length);
      else if (!tested(i)) list = v.o.filter(x => this.finds(x, i.x));
    // only typed ones can be told from the rest
    if (!(list.length ? list : v.o).every(isTyped)) return v;
    if (list.length && list.length < v.o.length) return V.withFlags(v, 0, list);
    return v.f & ~NIL ? V.withFlags(v, 0) : v;
  }
  listing(o) { if (this.now && !this.frozen) (o.enumerated ??= new Set()).add(this.now); return true; }
  finds(o, key) {
    if (key === 'length' && (o.kind === 'array' || o.kind === 'func')) return true;
    return this.chain(o).some(p => this.field(p, key).exists || p.anything || p.protoSlot && this.protosOf(p) === null);
  }

  memSlot(c, b) {
    let s = c.mem.get(b);
    if (!s) { c.mem.set(b, s = new Slot(b.name)); s.place = true; }
    return s;
  }

  throws(name) { this.write(this.thrown, objOf(this.errorCls(name))); }
  unknown() { this.write(this.thrown, ANY); }
  // general code gets values of the instruction
  sees() { if (this.now && !this.frozen) this.now.signs = true; }
  callUnknown(args) {
    this.sees();
    for (const x of args) {
      this.escape(x);
      if (x.f === ARGS && !this.frozen) for (const s of this.now.c.list) this.escape(this.read(s));
    }
    this.unknown();
    return ANY;
  }

  constructed(x, at, i) {
    const f = this.field(x, 'prototype'), p = this.read(f);
    const none = !!x.fn.bound || p.f && !(p.f & O) && !p.o.length;
    if ((none || p.f === 0 && p.o.length === 1) && !(f.loose && !f.keep)) {
      const q = none ? this.ObjectPrototype : p.o[0];
      const own = this.split?.has(maker(x)) ? this.placed(x, q, at, i) : null;
      if (own) return own;
      if (p.inst instanceof HObj && q.single === p.inst) {
        const c = this.instanceOf(p.inst);
        c.alloc = true;
        return c;
      }
      const c = this.keyed('new ' + q.id + 'r', () => this.newCls('object', q, x.fn.name || 'object'));
      c.alloc = c.ctor = true;
      c.owner = q;
      return c;
    }
    const c = this.keyed('new of ' + x.id, () => {
      const c = this.newCls('object', null, x.fn.name || 'object');
      c.protoSlot = f;
      c.owner = x;
      return c;
    });
    c.alloc = c.ctor = true;
    if (f.loose && !f.keep || p.f & ~O) this.loosen(c); else if (f.loose) this.expose(c);
    return c;
  }
  // null when there are too many
  placed(x, q, c, i) {
    const site = `${c.fn.id} ${this.place(c, i)}`;
    let ctx = this.context(c), depth = 0;
    // the same kind made at the same place inside itself is one
    for (let p = ctx; p; p = p.ctx, depth++) if (p.site === site && p.by === x) return p;
    if (depth > 4) ctx = null;
    const key = `new ${q.id} at ${site}${ctx ? ' in ' + ctx.id : ''}`;
    let k = this.byKey.get(key);
    if (k) return k;
    const n = this.contexts.get(maker(x)) ?? 0;
    if (n >= CONTEXTS || this.frozen) return null;
    this.contexts.set(maker(x), n + 1);
    k = this.keyed(key, () => this.newCls('object', q, x.fn.name || 'object'));
    k.alloc = k.ctor = true;
    k.site = site;
    k.by = x;
    k.ctx = ctx;
    if (!q.single) k.owner = q;
    return k;
  }
  // of: what a function gets when nobody knows how many there are
  construct(c, i, f, args, lits, of = null) {
    let r = BOT;
    const natives = !of && !(f.f & O) && f.o.length > 1 && f.o.every(x => x.kind === 'native' && !x.some);
    if (natives) for (const x of f.o) r = join(r, generalCall(this, c, i, x.native, UNDEF, taken(x.native, args), true));
      else if (f.f & O || f.o.filter(x => !isTyped(x)).length > 1) {
        const rest = f.o.filter(x => !isTyped(x));
        if (f.f & O || !rest.every(x => x.kind === 'func')) { this.escape(f); this.callUnknown(args); r = OBJECT; }
          else for (const x of rest) if (x.fn.constructs) {
            const cls = this.constructed(x, c, i);
            this.expose(cls);
            const ret = this.callKnown([ x ], objOf(cls), of?.(x.fn).args ?? args, objOf(x));
            r = join(r, objOf(cls));
            if (ret.o.length || ret.f & O) r = join(r, V.withFlags(ret, O));
          } else this.throws('TypeError');
      }
    if (f.f & ~O) this.throws('TypeError');
    if (!natives) for (const x of r !== BOT ? f.o.filter(isTyped) : f.o) {
      if (x.kind === 'native') { r = join(r, of ? (this.callUnknown(args), OBJECT) : this.native(c, i, x.native, UNDEF, args, true)); continue; }
      if (x.kind === 'host') { r = join(r, OBJECT); this.callUnknown([ objOf(x), ...args ]); continue; }
      if (x.kind !== 'func' || !x.fn.constructs) { this.throws('TypeError'); continue; }
      const cls = this.constructed(x, c, i), own = of?.(x.fn);
      const ret = this.invoke(c, i, objOf(x, x.single), objOf(cls), own?.args ?? args, own?.lits ?? lits, objOf(x, x.single), own ? null : args.length);
      if (ret.f & ~O) r = join(r, objOf(cls));
      if (ret.o.length || ret.f & O) r = join(r, V.withFlags(ret, O));
    }
    return r;
  }
  // null when unknown, SOME when another of the class can be one
  isInstance(o, f) {
    if (f.f & O || o.gives || o.leaked && o.kind === 'object' || o.type === TYPES.proxy || f.o.some(x => x.bound || x.fn?.bound || this.has(x, this.HAS_INSTANCE))) return null;
    let any;
    for (const x of f.o) {
      if (x.kind !== 'func' && x.kind !== 'native') return null;
      const s = this.field(x, 'prototype'), p = this.read(s);
      if (p.f || p.o.length !== 1 || s.absent || s.loose && !s.keep) return null;
      const r = this.inherits(o, p.o[0]);
      if (r === null || any !== undefined && any !== r) return null;
      any = r;
    }
    return any ?? null;
  }
  inherits(o, target) {
    if (!o.realm) this.asking(o);
    if (this.mayMove(o) || this.mayStray(o)) return null;
    const list = this.protosOf(o);
    if (list === null) return null;
    if (o.protoSlot && (!list.length || o.protoSlot.av.f & N)) return null;
    let any;
    for (const p of list) {
      const r = p === target ? target.single ? true : SOME : this.inherits(p, target);
      if (r === null || any !== undefined && any !== r) return null;
      any = r;
    }
    return any ?? false;
  }
  // whether unknown code can't have instances of these
  keeps(f) {
    return !f.f && f.o.length > 0 && f.o.every(x => {
      if (x.kind !== 'func') return false;
      const s = this.field(x, 'prototype'), p = this.read(s);
      return !p.f && p.o.length > 0 && !s.absent && p.o.every(y => { this.asking(y); return known(y); });
    });
  }
  // one of the language's objects that has nothing but what these have. f: what is asked for
  plainHost(o, f) { return o.kind === 'host' && o.proto?.realm && !o.protoSlot && !o.moved && !f.exists && !this.givenTo(f.name); }
  // null when it depends
  contains(o, key) {
    const f = this.field(o, key);
    this.read(f);
    if ((o.kind === 'array' || o.kind === 'func') && (key === 'length' || key === 'name')) return null;
    this.alters(o, key);
    if (o.leaked && !o.realm) return this.plainHost(o, f) && !NUMBERED_NAME.test(key) && isBot(this.strewnAs(key)) && isBot(this.read(this.strays)) ? this.contains(o.proto, key) : null;
    if (f.exists) return f.absent ? null : true;
    if (o.realm && (o.single?.unknown?.has(key) || isSymbolName(key) && o.single?.ownSymbols?.has(key))) return o.deleted ? null : true;
    if (o.realm && isSymbolName(key) && !o.single?.ownSymbols) return null;
    if (o === this.global && this.realm.globals.has(key) && !o.deleted?.has(key)) return true;
    if (o === this.global && this.realm.lacks(key)) return null;
    if (this.wild(o, key) || this.inExtra(o, key)) return null;
    if (o.realm) this.asking(o);
    if (o.realm && (o.anyName || !isBot(this.read(this.nameSlot(key))))) return null;
    const list = this.protosOf(o);
    if (list === null) return null;
    // some of them can inherit from nothing
    let any = list.length && o.protoSlot?.av.f & N ? false : undefined;
    for (const p of list) {
      const r = this.contains(p, key);
      if (r === null || any !== undefined && any !== r) return null;
      any = r;
    }
    return any ?? false;
  }
  // what of v fits, a class or the prototype of a kind of values
  part(v, fits, nothing) {
    let drop = nothing ? 0 : NIL;
    for (const t of [ S, NUM, BOOL, BIG, SYM ]) if (v.f & t && !fits(this.primitiveProto(t)[0], t)) drop |= t === NUM ? NUM | NZ : t;
    const o = v.o.filter(x => { if (fits(x, 0)) return true; this.asking(x); return false; });
    return V.withFlags(v, ~drop, o.length === v.o.length ? v.o : o);
  }
  // what can have had such a property: x in x.key === by
  owners(v, { of, how, maybe }, by) {
    const may = x => !isBot(V.refine(how, x, by));
    if (by) for (const x of by.o) if (!x.leaked && !x.realm) this.asking(x);
    return this.part(v, (x, t) => may(t === S && of === 'length' ? LENGTH : this.lookup(x, of)), maybe && may(UNDEF));
  }
  // what can have a key, or not: x in key in x, also in key in Object(x)
  having(v, yes, k, object) {
    if (object && isBot(object)) return BOT;
    if (object && (object.f || object.o.some(x => x.native !== 'Object'))) return v;
    const key = this.nameIn(k), fits = x => key === null || this.contains(x, key) !== !yes;
    return object ? this.part(v, fits, fits(this.clsOf(this.realm.ObjectPrototype))) : this.part(V.withFlags(v, ~(S | NUM | NZ | BOOL | BIG | SYM)), fits, false);
  }
  // a key known well enough to say whether an object has it
  nameIn(k) {
    const key = k.sym ? symbolName(k.sym) : constOf(k)?.v;
    return typeof key === 'string' && !/^\d|^__proto__$/.test(key) && !this.it.late.has(key) ? key : null;
  }
  numbers(k) { return (k.f & NUM) !== 0 && !(k.f & ~(NUM | NZ)) && !k.o.length; }
  // enumerable keys, own then inherited. null when unknown
  keysOf(o, out = [], own = false, hidden = new Set()) {
    if (!own) this.anyKey(o);
    if (o === this.watched) throw SHARED;
    const from = out.length;
    const hides = k => out.includes(k) || hidden.has(k) || isPrivate(k) || isSymbolName(k);
    if (!o.ranked) {
      for (const x of o.insts) for (const [ k, q ] of x.props) if ((q.e || own === 'all') && !hides(k)) { if (q.at) return null; out.push(k); }
      if (o.keys) for (const k of o.keys) if (!hides(k)) out.push(k);
    }
    for (const [ k, f ] of o.fields) if (f.exists && (f.e || own === 'all') && !hides(k)) {
      if (o.realm && f.absent) { o.listed = true; (o.enumerated ??= new Set()).add(this.now); return null; }
      out.push(k);
    }
    const more = out.splice(from), at = k => /^(0|[1-9]\d{0,9})$/.test(k) && +k < 4294967295;
    out.push(...more.filter(at).sort((x, y) => x - y), ...more.filter(k => !at(k)));
    if (this.now) (o.enumerated ??= new Set()).add(this.now);
    o.listed = true;
    if (o.realm) this.asking(o);
    if (o.realm ? o.anyName : o.loose) return null;
    if (own) return out;
    const list = this.protosOf(o);
    if (list === null) return null;
    // what is not enumerable hides inherited ones too
    for (const [ k, f ] of o.fields) if (f.exists && !f.e) hidden.add(k);
    for (const p of list) if (p === this.global || !this.keysOf(p, out, false, hidden)) return null;
    return out;
  }
  // [ class, names of its own fields ] for objects that all have a layout. null when there can be something else
  // what is true of all its names, see factsOf
  namesAre(x, own = true, all = false) {
    if (!known(x)) return 0;
    if (this.now) (x.enumerated ??= new Set()).add(this.now);
    this.asking(x);
    let r = x.kind === 'array' ? V.DIGITS : V.ALL_FACTS;
    if (x.extra && !isBot(this.read(x.extra))) r &= x.kind === 'array' ? V.NUMBERS & (x.anyText ? x.facts : V.ALL_FACTS) : x.facts;
    if (x.anyAccess) return 0;
    this.ownFields(x);
    for (const f of x.fields.values()) if ((f.exists || f.accessor) && !isPrivate(f.name) && !isSymbolName(f.name)) r &= V.textFacts(f.name);
    if (all) for (const k of x.kind === 'func' ? [ 'name', 'length', 'prototype' ] : x.kind === 'array' ? [ 'length' ] : x.kind === 'regexp' ? [ 'lastIndex' ] : x.kind === 'error' ? [ 'message', 'stack', 'cause', 'errors' ] : EMPTY) r &= V.textFacts(k);
    if (own) return r;
    for (const p of this.protosOf(x) ?? [ this.global ]) r &= p === this.global ? 0 : p.realm ? this.keysOf(p)?.reduce((r, k) => r & V.textFacts(k), V.ALL_FACTS) ?? 0 : this.namesAre(p, false);
    return r;
  }
  // these names, null when there can be others
  namesFor(x, own, all, out) {
    if (!known(x) || x.kind !== 'object' || x.anyAccess) return null;
    if (this.now) (x.enumerated ??= new Set()).add(this.now);
    this.asking(x);
    if (x.extra && !isBot(this.read(x.extra))) return null;
    this.ownFields(x);
    for (const k of x.keys ?? EMPTY) if (!isPrivate(k) && !isSymbolName(k)) out.add(k);
    for (const f of x.fields.values()) if ((f.exists || f.accessor) && (all || f.listed) && !isPrivate(f.name) && !isSymbolName(f.name)) out.add(f.name);
    if (own) return out;
    for (const p of this.protosOf(x) ?? [ this.global ]) {
      const l = p === this.global ? null : p.realm ? this.keysOf(p) : this.namesFor(p, false, all, out);
      if (!l) return null;
      if (p.realm) for (const k of l) out.add(k);
    }
    return out;
  }
  // whether one of them can have symbols
  someSymbol(v) {
    return !!(v.f & O) || v.o.some(x => {
      if (!known(x) || x.kind !== 'object') return true;
      if (this.now) (x.enumerated ??= new Set()).add(this.now);
      this.asking(x);
      this.ownFields(x);
      return x.anySymbol || [ ...x.fields.values() ].some(f => (f.exists || f.accessor) && isSymbolName(f.name));
    });
  }
  namesIn(v, own = true, all = false) {
    const names = new Set();
    if (!(v.f & (O | S)) && v.o.every(x => this.namesFor(x, own, all, names)) && names.size <= V.MAX_TEXTS) return [ ...names ].reduce((r, k) => join(r, constAV(k)), BOT);
    return V.textOf(v.f & O ? 0 : v.o.reduce((r, x) => r & this.namesAre(x, own, all), v.f & S ? V.DIGITS & (all ? V.textFacts('length') : V.ALL_FACTS) : V.ALL_FACTS));
  }
  ownNames(v, own = true) {
    if (v.f & ~(NIL | NUM | NZ | BOOL)) return null;
    const out = [];
    for (const x of v.o) {
      const names = isTyped(x) && x.kind === 'object' ? this.keysOf(x, [], own) : null;
      if (!names) return null;
      out.push([ x, names ]);
    }
    return out;
  }
  // what copying takes, symbols too
  copied(v) {
    const list = this.ownNames(v);
    return list?.some(([ x ]) => x.symbols && [ ...x.fields.values() ].some(f => f.exists && isSymbolName(f.name))) ? null : list;
  }
  ownValue(c, i, v, x, key) { return this.heldBy(x, v.inst, key) ?? this.lookup(x, key, c, i); }
  // what { a, ...rest } leaves of an object
  restCls(i, x) {
    const from = x.from ?? x, cls = this.siteCls('object', this.nodeOf(i), this.realm.ObjectPrototype, 'rest' + from.id);
    cls.from = from;
    return cls;
  }

  primitiveProto(f) {
    const out = [];
    if (f & S) out.push(this.clsOf(this.realm.StringPrototype));
    if (f & NUM) out.push(this.clsOf(this.realm.NumberPrototype));
    if (f & BOOL) out.push(this.clsOf(this.realm.BooleanPrototype));
    if (f & BIG) out.push(this.clsOf(this.realm.BigIntPrototype));
    if (f & SYM) out.push(this.clsOf(this.realm.SymbolPrototype));
    return out;
  }
  givesSelf(o) {
    if (o.kind !== 'func' || o.leaked) return false;
    for (let p = o; p; p = p.proto) {
      if (p.realm) return !!p.single?.ownSymbols?.has(this.SPECIES);
      if (p.protoSlot || this.field(p, this.SPECIES).exists) return false;
    }
    return false;
  }
  // whether what makes another array from one of these makes an array: their constructor decides
  makesArrays(v) {
    const { realm, SPECIES } = this, said = this.givenTo(SPECIES), own = this.field(this.clsOf(realm.globals.get('Array')), SPECIES);
    const only = (v, f, is) => !(v.f & ~(f | O)) && !(v.f & O && said) && v.o.every(is);
    this.read(own);
    return !own.exists && only(v, -1, x => x.kind !== 'array' && x.single !== realm.ArrayPrototype ||
      only(this.lookup(x, 'constructor'), U, y => y.native === 'Array' || only(this.lookup(y, SPECIES), NIL, () => false)));
  }
  redefined(o, key, v) {
    const f = this.field(o, key);
    if (!f.exists) f.late = true;
    this.writeField(f, v, true);
  }
  // functions under computed keys, their title is null when it is only known at runtime
  titles(v, k, prefix) {
    if (isBot(k)) return;
    const key = k.sym ? symbolName(k.sym) : constOf(k) ? String(constOf(k).v) : null, title = key === null ? null : prefix + V.nameOf(key);
    for (const x of v.o) if (x.kind === 'func') {
      const { fn } = x;
      if (fn.title === undefined) fn.title = fn.called === undefined || fn.called === title ? title : null; else if (fn.title !== title) fn.title = null;
      if (fn.title === null && (x.loose || x.nameRead)) this.loosen(x);
    }
  }
  asksName(x) {
    x.nameRead = true;
    if (x.fn?.title === null) this.loosen(x);
  }
  // what goes over a list is an object of the program as long as all that is done with it is going on, holding it
  // and comparing it. by: the function that makes it, cls: what that makes, next and self: the functions of those
  iterating(name, by) { return by.iter = { name, by, cls: null, next: null, self: null, gone: false }; }
  ofIterating(x, key) {
    const { iter } = x;
    if (iter.cls === x) {
      if (isPrivate(key)) return this.read(this.field(x, key));
      const k = key === this.ITERATOR ? 'self' : key;
      if (k === 'next' || k === 'self') {
        if (iter[k] === null && !this.frozen) {
          const f = new HObj('function', this.realm.FunctionPrototype);
          f.fn = instance(`${iter.name} ${k}`, 0, iter.by.fn.unit);
          f.env = null;
          this.own.add(f);
          iter[k] = this.avOf(f);
          iter[k].o[0].iter = iter;
        }
        return iter[k] ?? ANY;
      }
      if (key === 'return' && isBot(this.strewnAs(key))) return UNDEF;
    } else if (key === 'call' || key === 'apply') return this.find(x, x, key);
    this.withdraw(iter);
    return this.frozen ? ANY : BOT;
  }
  // from here on the language makes it
  withdraw(iter) {
    if (iter.gone || this.frozen || this.withdrawn.includes(iter)) return;
    this.withdrawn.push(iter);
    this.loosenings++;
  }
  takeBack() {
    const dead = new Set(), all = [ ...new Set(this.clones.values()) ];
    for (const iter of this.withdrawn.splice(0)) {
      iter.gone = true;
      for (const x of [ iter.cls, ...[ iter.next, iter.self ].map(v => v?.o[0]) ]) if (x) dead.add(x);
      for (const n of iter.by.callers) { n.general = true; this.push(n); }
      iter.by.callers.clear();
      iter.by.retired = true;
    }
    for (const c of all) if (dead.has(c.custom) || dead.has(c.cls)) c.dropped = true;
    for (const c of all) if (c.dropped) { for (const n of c.callers) if (!n.c.dropped) this.push(n); } else for (const n of c.nodes) {
      // what was only built for going over these is built again without
      if (!n?.own?.some(x => dead.has(x))) continue;
      n.own = n.own.filter(x => !dead.has(x));
      n.of = n.of.filter(x => !dead.has(x));
      if (n.own.length) continue;
      n.i.x.node._owns = undefined;
      this.renewing.add(this.textOf(c, n.i));
    }
    this.forget();
    this.bury(dead);
  }
  // where some of v are made by the language all of them are
  mixes(v) {
    if (!v.o.some(x => x.iter !== null) || !v.o.some(x => x.gives)) return false;
    for (const x of v.o) if (x.iter !== null) this.withdraw(x.iter);
    return true;
  }
  checkIterating() {
    if (!this.classes.some(x => x.iter !== null && x.iter.cls === x)) return;
    for (const c of new Set(this.clones.values())) {
      const iter = c.cls?.iter;
      // for the language they all have the same functions
      if (iter && c.cls !== iter.by && !c.cls.retired && !(c.thisv.av.f === 0 && c.thisv.av.o.every(x => x === iter.cls))) this.withdraw(iter);
      for (const i of c.ssa.instrs) {
        const v = c.vals[i.id];
        if (c.reach[i.b.id] && v instanceof AV && !this.mixes(v)) for (const x of v.o) if (x.iter !== null && i.uses.some(u => c.reach[u.b.id] && !this.goesOn(c, u, i, x))) this.withdraw(x.iter);
      }
    }
  }
  // whether u does with the value i nothing that tells x from what the language makes
  goesOn(c, u, i, x) {
    const at = u.a.indexOf(i), once = at === u.a.lastIndexOf(i), other = () => c.vals[u.a[1 - at].id];
    switch (u.op) {
      case 'phi': case 'refine': case 'tdz': case 'ret': case 'br': case 'typeof': case 'getprop': case 'callm': case 'object': case 'array': case 'setmem': case 'yield': return true;
      case 'call': return at > 0 || once && x.iter.cls !== x;
      case 'callspread': case 'new': case 'newspread': case 'setvar': case 'defprop': case 'makeenv': return at > 0;
      case 'setprop': return at > 0 || isPrivate(u.x);
      case 'setelem': return at > 1;
      case 'getelem': return at === 0 && once && V.isStatic(other()) && !other().o.length;
      case 'un': return u.x === '!';
      // those of two iterators are the same function
      case 'bin': return !once ? /^[!=]==?$/.test(u.x) : /^[!=]==$/.test(u.x) ? x.iter.cls === x || !(other().f & O) && !other().o.some(y => y.kind === 'func' || y.kind === 'native') : /^[!=]=$/.test(u.x) && !(other().f & ~NIL) && !other().o.length;
      case 'rt': return /^(own|isobject|getiter|pushall|coercible)$/.test(u.x.name) || u.x.name === 'push' && at > 0;
    }
    return false;
  }
  // recv: what getters are called on, a class or any value
  lookup(o, key, c = null, i = null, recv = o) {
    if (o.iter !== null) return this.ofIterating(o, key);
    if (key === 'length' && o.kind === 'host' && o.type in V.ELEMENTS) {
      const g = this.getterOf(o, key);
      if (g?.sure) return LENGTH;
      if (g) { this.unknown(); return ANY; }
    }
    if (key === 'length') {
      if (o.kind === 'array') return o.leaked ? this.read(this.lengths) : LENGTH;
    }
    if (o.kind === 'func' && (key === 'name' || key === 'length')) {
      const f = this.field(o, key), own = key === 'name' ? STRING : constAV(o.fn.length);
      if (key === 'name') this.asksName(o);
      this.read(f);
      if (o.leaked && !isBot(this.read(this.fnNames))) return ANY;
      if (!f.exists) return own;
      if (f.late || f.absent) return join(own, this.find(o, o, key, c, i, recv));
    }
    if (key === '__proto__') { this.loosen(o); return ANY; }
    if (o.match && !o.leaked && OF_MATCH.includes(key)) {
      this.asking(o);
      // what makes it says so when it is looked at again
      if (o.loose) return this.field(o, key).exists ? this.find(o, o, key, c, i, recv) : this.read(this.field(o, key));
      if (key === 'index' || key === 'input') { o.asked = true; if (key === 'input') o.input = true; return key === 'index' ? LENGTH : STRING; }
      if (key === 'indices') return UNDEF;
      o.grouped = true;
      return this.read(o.groups);
    }
    if (o.gives && !o.sent && !o.leaked && key === 'return' && this.plainIterators() && isBot(this.strewnAs(key))) { this.asking(o); return UNDEF; }
    if (o.gives) { this.loosen(o); this.unknown(); return ANY; }
    if (key === this.SPECIES && !o.moved && this.givesSelf(o)) return objOf(o, o.single);
    if (o.kind === 'regexp') this.asking(o);
    if (o.kind === 'regexp' && !o.leaked && (key === 'source' || key === 'flags' || FLAGS[key])) {
      const e = o.single ?? o;
      if (!this.getterOf(o, key)?.sure) this.loosen(o); // for the getter, where that is asked all the same
        else return e.source === undefined ? FLAGS[key] ? BOOLEAN : STRING : constAV(FLAGS[key] ? e.flags.includes(FLAGS[key]) : key === 'source' ? e.source : e.flags);
    }
    if (o.kind === 'native' && (key === 'name' || key === 'length')) { const f = this.field(o, key); this.read(f); if (!f.exists) return key === 'name' ? STRING : V.NUMBER; }
    if (o.bound && !o.leaked && (key === 'name' || key === 'length') && !this.field(o, key).exists) return key === 'name' ? STRING : V.NUMBER;
    return this.find(o, o, key, c, i, recv);
  }
  find(o, p, key, c, i, recv = o) {
    // the constructor is one of them
    if (o.some && p === o) {
      if (o.maker) return join(this.find(o, o.proto, key, c, i, recv), this.lookup(this.clsOf(o.maker), key, c, i));
      if (STATICS.has(key) && !this.isMethod(o)) { this.unknown(); return ANY; }
    }
    if (p === o && (o.kind === 'host' || o.kind === 'regexp')) {
      const g = this.getterOf(o, key);
      if (g?.sure) return g.av;
      if (g && o.kind === 'host') { this.unknown(); return ANY; }
    }
    if (p !== o && elemented(p, key)) this.loosen(p);
    const f = this.field(p, key);
    let r = this.read(f);
    if (p === o && this.inExtra(p, key)) {
      const g = p.anyAccess ? this.read(p.anyAccess.getter) : BOT;
      return join(join(join(r, this.read(p.extra)), UNDEF), isBot(g) ? BOT : this.callBack(g, receiver(recv), []));
    }
    if (p.loose && p !== o && !p.realm && !o.realm) this.expose(o);
    if (p.realm) this.asking(p);
    if (p.realm ? p.loose || p.anyName : p.loose && p.leaked) {
      // a name only known at runtime can have been this one
      const over = p.rewrites && V.canBe(p.facts, key), any = p.anyName && (!f.exists || f.redefined || over);
      if (p.realm && p !== this.global && !p.leaked) {
        // logging is often wrapped method by method
        if (p.single === this.realm.globals.get('console') && !isBot(this.wildAt(key, p))) return ANY;
        if (any || !f.exists && p === o && p.kind !== 'object') { const v = this.wildAt(key, p); if (any || !isBot(v)) r = join(join(r, v), f.exists && !f.redefined ? BOT : UNDEF); }
      } else if (p.realm) {
        // the methods of its prototypes are taken not to be replaced without naming them
        const n = any || !f.exists && p === o ? join(this.read(this.nameSlot(key)), this.wildAt(key, p)) : this.read(this.nameSlot(key));
        if (!f.exists && !isBot(n)) r = join(n, UNDEF);
          else r = join(r, n);
      } else {
        if (p === o && (p.kind === 'host' ? this.plainHost(p, f) : p.kind !== 'object' && p.proto?.realm && !p.protoSlot && !f.exists)) {
          const q = this.find(o, p.proto, key, c, i, recv);
          const kept = !this.mayMove(p);
          if (kept && q.o.length === 1 && q.f === 0 && q.o[0].kind === 'native') return join(q, this.read(this.nameSlot(key)));
          if (kept && PLAIN[p.kind] && !PLAIN[p.kind].test(key) && !NUMBERED_NAME.test(key) && !p.anyName && !p.anyText) {
            const v = this.strewnAs(key);
            if (v.f & O) this.unknown();
            return join(q, v);
          }
        }
        return p === o ? (this.unknown(), ANY) : this.fromAnything(recv);
      }
    }
    if (p === this.global && !f.exists) {
      const g = this.realm.globals;
      if (g.has(key)) return this.avOf(g.get(key));
      if (this.realm.lacks(key)) return ANY;
    }
    if (p.realm && !f.exists && isSymbolName(key) && (!p.single?.ownSymbols || p.single.ownSymbols.has(key))) {
      const own = key === this.ITERATOR && !p.deleted && isBot(this.strewnAs(key)) && this.realm.iterators.get(p.single);
      return own ? join(r, this.avOf(own)) : ANY;
    }
    if (p.single?.unknown?.has(key)) return f.exists && !f.accessor ? join(ANY, r) : ANY;
    if (f.exists) {
      if (f.accessor) {
        const g = this.read(f.getter);
        const all = recv.loose && known(recv);
        if (!c && !all) r = ANY;
          else {
            const self = receiver(recv), v = isBot(g) ? UNDEF : all ? this.callBack(g, self, []) : this.quiet ? ANY : this.invoke(c, i, g, self, []);
            r = join(r, v.f & O || v.o.length > 1 ? outcomes(this, g, self) ?? v : v);
          }
      }
    } else r = p.realm && (p.loose || p.anyName) ? r : this.wild(p, key) ? this.read(p.extra) : BOT;
    // what it has besides its fields
    if (p !== o && !p.realm && (p.kind === 'array' ? /^(0|[1-9]\d*)$/.test(key) : p.kind === 'func' && (key === 'name' || key === 'length'))) {
      this.expose(o);
      this.expose(p);
      r = join(r, p.kind === 'array' ? this.read(p.elem) : this.lookup(p, key, c, i, recv));
    }
    if (p.anyAccess && this.wild(p, key)) { const g = this.read(p.anyAccess.getter); if (!isBot(g)) r = join(r, this.callBack(g, receiver(recv), [])); }
    if (f.exists && !f.absent) return r;
    const list = this.protosOf(p);
    if (list === null) return this.fromAnything(recv);
    if (p.protoSlot && !list.length) return p.protoSlot.av.f & N ? join(r, UNDEF) : r;
    let up = list.length ? BOT : UNDEF;
    for (const q of list) up = join(up, this.find(o, q, key, c, i, recv));
    if (p.protoSlot && p.protoSlot.av.f & N) up = join(up, UNDEF);
    return join(r, up);
  }
  // what one of several static objects has, as long as nothing sets it
  heldBy(x, o, key) {
    const p = o instanceof HObj && x.insts.length > 1 && known(x) ? o.props.get(key) : undefined;
    if (!p || p.get || p.set) return null;
    const f = this.field(x, key);
    this.read(f);
    return f.written || f.absent || f.accessor ? null : this.avOf(p.v);
  }
  // an unknown object can be the one of the language that has this
  findsMover(key) { if (key === 'setPrototypeOf') this.write(this.strays, ANY); }
  // a getter of what it inherits from gets it as this
  fromAnything(recv) {
    this.escape(receiver(recv));
    this.unknown();
    return ANY;
  }
  inherited(o, key, c = null, i = null) {
    const list = this.protosOf(o);
    if (list === null) return this.fromAnything(o);
    return list.reduce((r, p) => join(r, this.find(o, p, key, c, i, o)), list.length ? BOT : UNDEF);
  }
  // assumed until checkUnsets finds otherwise
  isUnset(c, i) {
    if (!c.custom || !unsets(c.ssa, c.fn).has(i) || i.x === 'length' && c.custom.kind === 'array') return false;
    let l = this.unsets.get(i);
    if (!l) this.unsets.set(i, l = { fn: c.fn, by: new Map() });
    if (!l.by.has(c.custom)) { if (this.frozen) return false; l.by.set(c.custom, c.fn.kind === 'fields' || [ ...c.callers ].every(n => CONSTRUCTS.test(n.i.op))); }
    return l.by.get(c.custom);
  }
  checkUnsets() {
    for (const [ i, { fn, by } ] of this.unsets) for (const [ cls, unset ] of by) if (unset) {
      const all = this.perFn.get(fn).list.filter(t => t.custom === cls), sets = unsets(this.ssaOf(fn), fn).get(i);
      if (isTyped(cls) && !this.wild(cls, i.x) && !this.gotten(cls, i.x) && V.isStatic(this.inherited(cls, i.x)) &&
        all.every(t => !t.adopts && !t.rooted && (fn.kind === 'fields' || [ ...t.callers ].every(n => CONSTRUCTS.test(n.i.op)))) &&
        [ ...this.field(cls, i.x).writers ?? [] ].every(n => n.c.fn === fn && n.c.custom === cls && sets.includes(n.i))) continue;
      by.set(cls, false);
      for (const t of all) this.push(this.node(t, i));
    }
  }
  // key: null for any
  // on the language's functions, on its other objects or on any without p
  wildAt(key, p) {
    let r = BOT;
    for (const on of p ? [ this.onFunctions(p) ] : [ '', 'f' ]) {
      r = join(r, this.read(this.wildSlot(on + '?')));
      for (const k of key === null ? [ '' ] : NUMBERED_NAME.test(key) ? [ key, '1' ] : [ key ]) r = join(r, this.read(this.wildSlot(`${on}.${k}`)));
    }
    return r;
  }
  wildSlot(key) {
    let s = this.wilds.get(key);
    if (!s) this.wilds.set(key, s = new Slot('realm.' + key));
    return s;
  }
  giveWild(k, v, p) {
    const n = constOf(k), on = this.onFunctions(p);
    this.write(this.wildSlot(on + (typeof n?.v === 'string' ? '.' + n.v : V.numberedKey(k) ? '.1' : '?')), v);
    this.write(this.wildSlot(on + '.'), v);
  }
  onFunctions(p) { return p.kind === 'native' && p.single !== this.realm.FunctionPrototype ? 'f' : ''; }
  anything(key = null) { return join(ANY, this.inRuntime() ? this.read(this.wildSeen) : this.wildAt(key)); }
  inRuntime() { return this.it.root.ours.has(this.now?.c.fn.unit); }
  // runtime modules only see objects passed to them
  seeWild(x) {
    if (x) this.wildOn.add(x);
    const av = join(this.wildSlot('.').av, this.wildSlot('f.').av);
    if (isBot(av)) return;
    const seen = x => x.leaked || [ ...x.single?.props.values() ?? [] ].some(p => this.byObj.get(p.v)?.leaked);
    if ([ ...this.wildOn ].some(seen)) this.write(this.wildSeen, av);
  }
  getProp(c, i, o, key) {
    if (this.secrets !== null) {
      if (isSymbolName(key)) { const r = this.secrets.read(o, key); if (r !== null) return r; }
      this.secrets.named(o, key);
    }
    if (this.given.has(key) && general(o)) this.giveOut(key, null, this.realm.global);
    let r = BOT;
    if (o.f & O) { this.unknown(); this.findsMover(key); r = this.anything(key); }
    if (o.f & ARGS) r = join(r, c.argcs ? LENGTH : constAV(c.list.length));
    if (o.f & S && key === 'length') {
      if (o.s) for (const s of o.s) r = join(r, constAV(s.length));
        else r = join(r, V.lengthIn(o) ? constAV(V.lengthIn(o)) : LENGTH);
      if (o.f & (NUM | BOOL | BIG | SYM)) r = join(r, UNDEF);
    } else for (const p of this.primitiveProto(o.f)) r = join(r, this.lookup(p, key));
    if (o.f & NIL) this.throws('TypeError');
    if (isPrivate(key)) {
      if (o.f) this.throws('TypeError');
      for (const x of o.o) if (this.owns(x, key)) r = join(r, this.lookup(x, key, c, i)); else this.throws('TypeError');
      return r;
    }
    for (const x of o.o) r = join(r, this.heldBy(x, o.inst, key) ?? this.lookup(x, key, c, i));
    // of typed arrays only
    if (key === 'length' && o.least && !o.f && r.f === LENGTH.f && !r.o.length && V.buffers(o)) r = V.int(o.least, r.hi);
    return r;
  }
  owns(x, key) {
    const f = this.field(x, key);
    this.read(f);
    return f.exists || x.leaked;
  }
  // null when not every object of the class has it
  ownsAlways(x, key) {
    if (x.kind === 'array' || x.leaked || /^\d|^__proto__$/.test(key)) return null;
    const f = this.field(x, key);
    this.read(f);
    return f.exists ? f.absent ? null : true : this.wild(x, key) ? null : false;
  }
  setProp(c, i, o, key, v) {
    if (isBot(v)) return;
    if (isPrivate(key)) {
      this.throws('TypeError');
      const list = o.o.filter(x => this.owns(x, key));
      if (list.length < o.o.length) o = V.withFlags(o, -1, list);
    }
    if (o.f & NIL) this.throws('TypeError');
    if (o.f & O) { this.escape(v); this.writeName(key, v); this.unknown(); if (key === 'length') this.long(v); if (key === '__proto__') this.write(this.strays, v); }
    if (o.f & (S | NUM | BOOL | BIG | SYM)) this.throws('TypeError');
    for (const x of o.o) if (x.kind === 'host' && !x.realm && !adorns(x, key)) this.loosen(x);
    for (const x of o.o) {
      if (x.kind === 'array' && key === 'length' && (v.f & ~(NUM | NZ) || v.o.length)) this.loosen(x);
      if (x.kind === 'array' && key === 'length') {
        this.stretch(x, v);
        x.resized = true; this.shortens(x); this.write(x.elem, UNDEF); this.escape(v); continue; }
      if (key === '__proto__') { this.loosen(x); this.moved(x, v); }
      if (this.now && x.enumerated && !this.field(x, key).exists) for (const n of x.enumerated) this.push(n);
      if (x.loose && !x.realm && !known(x)) {
        const f = this.field(x, key);
        if (!f.exists && x.kind !== 'object') { this.there(f); for (const r of f.readers) this.push(r); }
        this.escape(v);
        this.unknown();
        continue;
      }
      if (x.some) { this.setNative(x, v, constAV(key)); continue; }
      const own = this.field(x, key);
      this.read(own);
      if (x.kind === 'func' && (key === 'name' || key === 'length') && !own.exists) { this.throws('TypeError'); this.loosen(x); }
      if (x.closed && !own.exists) this.expose(x);
      if (own.accessor) { this.callSetter(c, i, own, x, v); if (isBot(own.av)) continue; }
      if (x.anyAccess && this.wild(x, key)) { const f = this.read(x.anyAccess.setter); if (!isBot(f)) this.callBack(f, objOf(x, x.single), [ v ]); }
      if (x.loose) this.throws('TypeError');
      if (own.ro) { this.readOnly(x); if (x.realm && !own.redefined) continue; } // it can be written before that
      // only literals and static objects are sure to have it before a write
      if (!own.exists || own.absent || !x.insts.length && !x.keys?.includes(key)) {
        const sets = new Set(), sure = this.settersFor(x, key, sets);
        if (sure === null) { this.loosen(x); this.escape(v); continue; }
        if (sets.size) {
          for (const s of sets) this.callSetter(c, i, s, x, v);
          if (sure && !own.exists && !this.wild(x, key)) continue;
          // only known when it runs, some then don't have it themselves
          this.expose(x);
          this.lacks(own);
        }
      }
      this.putOn(x, key, v);
      this.writeField(own, v);
      if (x.kind === 'array') {
        x.anyName = true;
        this.write(x.extra, v);
        if (key === 'constructor') { this.escape(v); this.loosen(x); }
      }
    }
  }
  // only code holding the global object finds what is on it, all else can come from any value's prototypes
  putOn(x, key, v) { if (x.realm && (x !== this.global || x.leaked || PROTOCOL.has(key) || isSymbolName(key))) this.escape(v); }
  readOnly(x) {
    this.throws('TypeError');
    if (!x.realm) this.expose(x);
  }
  callSetter(c, i, f, x, v) {
    const s = this.read(f.setter);
    if (isBot(s)) this.throws('TypeError'); else if (x.loose && known(x)) this.callBack(s, objOf(x, x.single), [ v ]); else this.invoke(c, i, s, objOf(x, x.single), [ v ]);
  }
  // the accessor a write to p always ends at, null when none is above it, undefined when that isn't known
  accessorOn(p, key) {
    for (let own = false; p; p = p.proto) {
      if (p.protoSlot || p.moved || p.anyAccess || !p.realm && !isTyped(p) || p.kind === 'func' && /^(name|length|prototype)$/.test(key)) return;
      const f = this.field(p, key);
      this.read(f);
      if (f.accessor) return own || f.absent || p.realm ? undefined : f;
      if (f.ro) return;
      if (f.exists) { if (!f.absent) break; own = true; }
    }
    return null;
  }
  // what super.key = v does: 'call' a setter or define an 'own' property of this. null when it takes general code
  superSets(home, self, k) {
    const s = constOf(k), key = s && String(s.v);
    if (!s || home.f || self.f || /^(\d|(__proto__|length)$)/.test(key) || ![ ...home.o, ...self.o ].every(isTyped)) return null;
    let how = null;
    for (const h of home.o) {
      const list = this.protosOf(h);
      if (!list?.length) return null;
      for (const p of list) {
        const f = this.accessorOn(p, key), does = f === undefined ? null : f ? 'call' : 'own';
        if (!does || how && how !== does) return null;
        how = does;
      }
    }
    // it doesn't ask what is in between
    return how === 'own' && !self.o.every(x => this.accessorOn(x, key) === null) ? null : how;
  }
  // sets: the ones a write to x can reach. true when it always is one of them, null when unknown
  settersFor(x, key, sets, seen = new Set(), o = x) {
    // a class can stand for several objects of one chain
    if (seen.has(x)) return false;
    seen.add(x);
    const list = this.protosOf(x);
    if (list === null) return null;
    let sure = list.length > 0;
    const before = this.fixedSeen;
    for (const p of list) {
      const f = this.field(p, key);
      this.read(f);
      if (p.loose && !p.realm && !known(p)) return null;
      if (f.ro) this.fixedSeen++;
      const any = p.anyAccess && this.wild(p, key) ? p.anyAccess : null;
      if (f.accessor) sets.add(f);
      if (any) sets.add(any);
      if ((f.accessor || any) && p.loose && !p.realm && !o.realm) this.expose(o);
      if (f.exists && !f.absent) { sure &&= f.accessor && isBot(f.av); continue; }
      const above = this.settersFor(p, key, sets, seen, o);
      if (above === null) return null;
      sure &&= above;
    }
    if (this.fixedSeen !== before) this.readOnly(x);
    return sure;
  }
  define(o, key, v, e) {
    if (isBot(v)) return;
    if (o.f & O) { this.escape(v); this.writeName(key, v); this.overlay(key, v); }
    for (const x of o.o) {
      if (x.kind === 'array' && key === 'length' || x.loose && !x.realm && !known(x)) { this.loosen(x); this.escape(v); if (x.kind === 'host') this.overlay(key, v); continue; }
      if (this.now && x.enumerated && !this.field(x, key).exists) for (const n of x.enumerated) this.push(n);
      if (x.closed) this.expose(x);
      if (x.loose) this.throws('TypeError'); else this.asking(x);
      const f = this.field(x, key);
      this.shows(f, e);
      if (x.realm) this.escape(v);
      this.writeField(f, v, x.kind === 'object');
    }
  }
  // e is how it starts, a later definition can make it enumerable
  shows(f, e) {
    if (!f.exists) f.e = e;
      else if (e && f.e === false && !f.shown) { f.shown = true; for (const n of f.cls.enumerated ?? []) this.push(n); }
  }
  method(o, { key, kind, e }, fn) {
    if (kind !== 'get' && kind !== 'set') return this.define(o, key, fn, e);
    if (o.f & O) { this.escape(fn); this.overlay(key, ANY); }
    for (const x of o.o) {
      if (x.closed) { this.expose(x); this.throws('TypeError'); }
      const f = this.field(x, key);
      this.accessor(f);
      this.shows(f, e);
      if (!f.exists) { this.there(f); for (const r of [ ...f.readers, ...x.enumerated ?? [] ]) this.push(r); }
      this.write(kind === 'get' ? f.getter : f.setter, fn);
    }
  }
  // under names only known at runtime, in literals and classes
  defineAny(o, k, v, kind) {
    if (isBot(o) || isBot(k) || isBot(v)) return;
    const live = kind === 'get' || kind === 'set', own = x => known(x) && !(live && x.kind === 'array'), given = live ? ANY : v;
    this.renamed(k, given);
    if (o.f & O || !o.o.every(own)) { this.escape(k); this.escape(v); this.strew(k, given); this.renamesFn(o, k); this.overlay(null, given); }
    if (o.f) this.escape(V.withFlags(o, -1, []));
    for (const x of o.o) {
      if (!own(x)) {
        if (!x.anything) { x.anything = true; for (const n of [ ...this.implicit.readers, ...x.askers ?? [] ]) this.push(n); }
        this.escape(objOf(x));
        continue;
      }
      this.expose(x);
      if (x.kind === 'array') this.stretch(x, k);
      if (live) this.anyAccessor(x, k, kind === 'get' ? v : BOT, kind === 'set' ? v : BOT); else this.setAny(x, v, k, true);
    }
  }
  // [ this, function ] for each kind of receiver
  gotten(x, key) { return this.accessors(x, key).length > 0; }
  // all getters and setters of it
  // what a primitive is as an object, there is none of bigints and symbols
  wrapper(name) {
    return this.keyed('wrapper ' + name, () => {
      const c = this.newCls('object', this.clsOf(this.realm[name + 'Prototype']), name + ' object');
      c.alloc = true;
      c.wraps = WRAPPERS[name];
      this.expose(c);
      if (name === 'String') {
        this.setAny(c, STRING, LENGTH);
        this.writeField(this.field(c, 'length'), LENGTH);
      }
      return c;
    });
  }
  wrapped(v) {
    let r = V.withFlags(v, BIG | SYM, []);
    for (const k in WRAPPERS) if (v.f & WRAPPERS[k].f) r = join(r, objOf(this.wrapper(k)));
    return r;
  }
  getters(x, out = [], seen = new Set()) {
    if (seen.has(x) || x.realm) return out;
    seen.add(x);
    for (const f of [ ...x.fields.values(), x.anyAccess ]) if (f?.getter) out.push(f.getter, f.setter);
    for (const p of this.protosOf(x) ?? EMPTY) this.getters(p, out, seen);
    return out;
  }
  // those a property can be
  accessors(x, key, out = [], seen = new Set()) {
    if (seen.has(x)) return out;
    seen.add(x);
    const f = this.field(x, key);
    if (f.accessor) out.push(f);
    if (!f.accessor && !(f.exists && !f.absent)) for (const p of this.protosOf(x) ?? EMPTY) this.accessors(p, key, out, seen);
    return out;
  }
  methods(c, o, key, i = null) {
    const out = [];
    if (o.f & NIL) this.throws('TypeError');
    if (o.f & S) out.push([ V.withFlags(o, S, []), this.lookup(this.clsOf(this.realm.StringPrototype), key) ]);
    if (o.f & NUM) out.push([ V.withFlags(o, NUM | NZ, []), this.lookup(this.clsOf(this.realm.NumberPrototype), key) ]);
    if (o.f & BOOL) out.push([ V.withFlags(o, BOOL, []), this.lookup(this.clsOf(this.realm.BooleanPrototype), key) ]);
    if (o.f & BIG) out.push([ V.BIGINT, this.lookup(this.clsOf(this.realm.BigIntPrototype), key) ]);
    if (o.f & SYM) out.push([ V.SYMBOL, this.lookup(this.clsOf(this.realm.SymbolPrototype), key) ]);
    let recv = BOT, f = BOT;
    for (const x of o.o) {
      let m = x.gives && key === 'next' ? ANY : this.heldBy(x, o.inst, key) ?? this.lookup(x, key, i && c, i);
      if (x.loose && known(x) && this.gotten(x, key)) out.gets = true;
      // functions that aren't typed are called together, and what goes over maps is made together
      if (x.loose && known(x) || !isTyped(x) && !m.f && m.o.length === 1 && /^Function\.prototype\.(call|apply)$/.test(m.o[0].native)) { recv = join(recv, objOf(x, o.inst)); f = join(f, m); continue; }
      const like = x.kind === 'host' && !m.f && m.o.length === 1 && overTable(m.o[0].native) ? out.find(([ v, f ]) => v.o[0]?.type === x.type && f.o[0] === m.o[0]) : null;
      if (like) like[0] = join(like[0], objOf(x)); else out.push([ V.withFlags(o, 0, [ x ]), m ]);
    }
    if (recv.o.length) out.push([ recv, f ]);
    return out;
  }

  // those a method can be called on: what has nothing callable of that name only throws. when the others can be told by their kind
  callees(o, key) {
    if (o.f & (O | ARGS) || o.o.every(isTyped)) return { av: o, is: null };
    const kinds = new Map(), add = (kind, can) => kinds.set(kind, kinds.get(kind) || can);
    const calls = f => (f.f & O) !== 0 || f.o.some(x => !/^(object|array|regexp|error)$/.test(x.kind));
    for (const [ f, name ] of [ [ S, 'String' ], [ NUM, 'Number' ], [ BOOL, 'Boolean' ], [ BIG, 'BigInt' ], [ SYM, 'Symbol' ] ]) if (o.f & f) add(name, calls(this.lookup(this.clsOf(this.realm[name + 'Prototype']), key)));
    for (const x of o.o) add(groupOf(x), x.gives || this.gotten(x, key) || calls(this.heldBy(x, o.inst, key) ?? this.lookup(x, key)));
    const is = [ ...kinds ].filter(([ , can ]) => can).map(([ kind ]) => kind);
    if (!is.length || is.length === kinds.size) return { av: o, is: null };
    this.throws('TypeError');
    const f = [ [ S, 'String' ], [ NUM | NZ, 'Number' ], [ BOOL, 'Boolean' ], [ BIG, 'BigInt' ], [ SYM, 'Symbol' ] ].reduce((r, [ f, name ]) => is.includes(name) ? r | f : r, NIL);
    return { av: V.withFlags(o, f, o.o.filter(x => is.includes(groupOf(x)))), is, not: [ ...kinds.keys() ].filter(x => !is.includes(x)) };
  }
  // the name the method i calls was read under before, as the next of an iterator is, when that was of one of several classes
  readUnder(i, thisv) {
    if (i.op !== 'call' || thisv.f || thisv.o.length < 2 || !thisv.o.every(isTyped)) return null;
    const bare = x => { while (x.op === 'refine') [ x ] = x.a; return x; }, from = (f, o) => f.op === 'getprop' && bare(f.a[0]) === o ? f.x : null;
    const f = bare(i.a[0]), o = bare(i.a[1]);
    if (f.op !== 'phi' || o.op !== 'phi' || f.b !== o.b) return from(f, o);
    const names = new Set(f.a.map((x, k) => x.op === 'const' ? undefined : from(bare(x), bare(o.a[k]))));
    names.delete(undefined);
    return names.size === 1 ? [ ...names ][0] : null;
  }
  // those of them x is called on, as only they have it
  calledOn(i, x, thisv) {
    const key = this.readUnder(i, thisv);
    if (key === null) return thisv;
    const has = y => { const v = this.heldBy(y, thisv.inst, key) ?? this.lookup(y, key); return (v.f & O) !== 0 || v.o.includes(x); };
    return V.withFlags(thisv, 0, thisv.o.filter(y => y.gives || this.gotten(y, key) || has(y)));
  }
  // whether the version this is the fast one of leaves a method of these to general code
  leaves(c, i, o) { return !!c.general && (c.general.nodes[i.id]?.outside || (c.general.vals[i.a[0].id].f & O) !== 0 && !o.o.every(isTyped)); }
  // more than one function for a kind of value is left to general code, and what a getter gives
  mixedMethods(list) {
    if (list.gets) return true;
    list = list.filter(([ v ]) => !v.o.length || !isTyped(v.o[0]));
    if (list.length === 1 && list[0][0].o.length && known(list[0][0].o[0]) && !(list[0][1].f & O) && list[0][1].o.every(x => x.kind === 'func')) return false;
    if (list.some(([ , f ]) => !isBot(f) && !V.constOf(f) && (!V.isStatic(f) || f.o.length !== 1 || f.o[0].some))) return true;
    return list.some(([ v ]) => v.o.length || v.f & (BIG | SYM)) && list.some(([ , f ]) => f.o[0] !== list[0][1].o[0]);
  }

  keyOf(c, i, k) {
    if (k.f & O) this.unknown();
    let r = k.f & O ? new AV(k.f & ~O | S | SYM, k.lo, k.hi) : V.withFlags(k, -1, []);
    if (!k.o.length) return r;
    for (const o of k.o) r = join(r, this.toPrim(c, i, o, 'string'));
    return r;
  }
  getElem(c, i, o, k, sure = false) {
    if (isBot(k) || isBot(o)) return BOT;
    k = this.keyOf(c, i, k);
    if (isBot(k)) return BOT;
    this.anySymbol(o, k);
    if (!constOf(k)) for (const x of o.o) if (x.kind !== 'array') this.anyKey(x);
    let r = BOT;
    if (o.f & O) {
      if (this.secrets !== null && this.texts.has('for') && V.canBe(V.keyFacts(k), 'for')) this.secrets.openRegistry();
      this.escape(k);
      this.unknown();
      r = this.anything();
    }
    if (this.given.size && (k.f & (S | O) || k.o.length)) {
      const names = this.keyStrings(k), from = this.holders(o);
      if (!names) r = join(r, this.askedFrom(c, from));
        else if (o.f & (O | WRAPPED) || !o.o.every(isTyped)) for (const s of names) r = join(r, this.givenAs(s, from ?? this.elsewhere));
    }
    if (o.f & NIL) this.throws('TypeError');
    const numeric = k.f & (NUM | U), other = k.f & (O | SYM | BIG) || k.o.length, named = k.f & ~(NUM | NZ) || k.o.length;
    if (o.f & ARGS) {
      const { list } = c;
      // other names and what arrays inherit are looked up in an object
      if (k.f & ~(NUM | NZ | U) || k.o.length || this.above.length) return this.needsList(c);
      list.forEach((s, n) => { if (c.any || n >= k.lo && n <= k.hi) r = join(r, this.read(s)); });
      if (c.any || k.f & (D | NAN | U) || k.lo < 0 || k.hi >= list.length) r = join(r, UNDEF);
    }
    if (o.f & S) {
      r = join(r, numeric || k.f & S || other ? V.CHARACTER : BOT);
      if (!(o.s && !(k.f & ~(I | NZ)) && !k.o.length && k.lo >= 0 && o.s.every(s => k.hi < s.length))) r = join(r, this.besides());
      if (named & ~U) r = join(r, LENGTH);
    }
    if (o.f & (NUM | BOOL | BIG | SYM)) r = join(r, this.besides());
    if (named & ~U) for (const p of this.primitiveProto(o.f)) r = join(r, this.anyProp(p, k));
    for (const x of o.o) {
      if (x.kind === 'array') {
        const own = numeric ? this.nth(x, k) : null;
        if (own) r = join(r, own); else if (numeric) r = join(r, sure && !x.loose ? this.read(x.elem) : join(this.read(x.elem), this.gapOf()));
        if (named) r = join(r, join(this.read(x.extra), UNDEF));
        if (other || k.f & S && !(k.s && k.s.every(s => !/^\d/.test(s)))) { this.escape(k); r = join(r, this.anyProp(x, k)); }
          else if (k.f & S) for (const s of k.s) { if (k.s.length > 1) this.alters(x, s); r = join(r, this.lookup(x, s, c, i)); }
        continue;
      }
      if (x.kind === 'host' && x.type in V.ELEMENTS && !(k.f & ~(NUM | NZ | U)) && !k.o.length) { r = join(r, join(V.ELEMENTS[x.type].av, V.within(o, k) ? BOT : UNDEF)); continue; }
      if (x.loose && !x.realm && !known(x)) { this.escape(k); this.unknown(); r = join(r, ANY); continue; }
      const numbered = this.indexes(x, k), names = numbered === null && this.keyStrings(k);
      if (names === null) { this.escape(k); r = join(r, this.anyProp(x, k)); continue; }
      if (numbered) {
        r = join(r, UNDEF);
        for (const n of numbered) r = join(r, this.lookup(x, n, c, i));
        for (const p of this.chain(x)) if (p.extra) r = join(r, this.read(p.extra));
        if (!named) continue;
      }
      const more = names || this.keyStrings(V.without(k, NUM | NZ));
      if (more === null) { this.escape(k); r = join(r, this.anyProp(x, k)); continue; }
      for (const s of more) {
        r = join(r, this.lookup(x, s, c, i));
        if (this.it.late.has(s)) r = join(r, this.avOf(this.it.late.get(s)));
      }
    }
    return r;
  }
  // an unknown symbol can name any symbol property
  anySymbol(o, k) {
    if (k.f & (SYM | O)) for (const x of o.o) for (let p = x; p && !p.realm && !p.symbolRead; p = p.proto) {
      p.symbolRead = true;
      if (p.symbols) this.expose(p);
    }
  }
  // one of the functions of an object, which have none themselves
  isMethod(x) { return x.some && !x.maker && x.native !== '*' && !x.native.endsWith('.prototype.*'); }
  // one of the functions of what is there
  someNative(path) {
    this.secrets?.met(path);
    const name = OTHERS[path + '.*'] ? path + '.*' : '*';
    return this.keyed('some native ' + name, () => {
      const c = this.newCls('native', this.clsOf(this.realm.FunctionPrototype), 'native');
      c.native = name;
      c.maker = name.endsWith('.prototype.*') && this.realm.globals.get(name.slice(0, -12)) || null;
      c.realm = c.loose = c.some = true;
      return c;
    });
  }
  // through a getter, asked for by a name only known at runtime
  gives(f, x) {
    const g = this.read(f.getter), v = f.av ? this.read(f) : BOT;
    if (isBot(g)) return join(v, UNDEF);
    this.expose(x);
    return join(v, this.callBack(g, objOf(x, x.single), []));
  }
  anyProp(x, k, own = false) {
    let r = UNDEF;
    const facts = k ? V.keyFacts(k) : 0;
    const seen = new Set(), visit = p => {
      if (seen.has(p) || r.f & O) return;
      seen.add(p);
      if (this.now) (p.enumerated ??= new Set()).add(this.now);
      if (p.realm) {
        const path = p.maker ? p.native.slice(0, -12) : this.realm.paths.get(p.single);
        if (!(facts & V.homeOf(path)) && !this.isMethod(p)) r = join(r, objOf(this.someNative(path)));
        for (const f of this.accessible(p)) if (V.canBe(facts, f.name)) r = join(r, this.gives(f, x));
        if (p === x) for (const [ n, { v } ] of p.single?.props ?? []) if (typeof n === 'string' ? V.canBe(facts, n) : !facts) {
          if (!(v instanceof HObj)) r = join(r, constAV(v)); else if (!v.native) r = join(r, objOf(this.clsOf(v)));
            else if (path && v.native !== `${path}.${typeof n === 'string' ? n : '@'}`) r = join(r, objOf(this.clsOf(v)));
        }
        if (!p.added) {
          p.added = new Slot(p.name + '[*]');
          for (const f of p.fields.values()) if (f.runtime) p.added.av = join(p.added.av, f.av);
        }
        r = join(r, this.read(p.added));
        if (p.leaked || p === this.global) r = join(r, this.read(this.nameSlot('*')));
        const wild = this.wildAt(null, p);
        if (p.anyName || p.kind !== 'object' || !this.inRuntime()) r = join(r, wild);
        if (!this.wildOn.has(p)) this.seeWild(p);
      } else if (p.loose && !known(p)) {
        if (p !== x) this.fromAnything(x);
        r = this.anything();
        return;
      }
      if (p.kind === 'func' && p.fn?.generator && V.canBe(facts, 'prototype')) { this.loosen(p); r = this.anything(); return; }
      this.alters(p, null, k);
      if (p.kind === 'array') r = join(r, join(join(this.read(p.elem), this.read(p.extra)), V.canBe(facts, 'length') ? this.read(this.lengths) : BOT));
        else if (p.extra) r = join(r, this.read(p.extra));
      if (p.kind === 'func' && (V.canBe(facts, 'name') || V.canBe(facts, 'length'))) { this.asksName(p); r = join(r, join(STRING, LENGTH)); }
      if (!p.realm) {
        this.ownFields(p);
        for (const f of p.fields.values()) if (f.exists && V.canBe(facts, f.name)) r = join(r, f.accessor ? this.gives(f, x) : this.read(f));
        if (p.anyAccess) r = join(r, this.gives(p.anyAccess, x));
      }
      const list = own ? [] : this.protosOf(p);
      if (list === null) r = this.fromAnything(x); else for (const q of list) { if (q.loose && !q.realm && isTyped(x)) this.expose(x); visit(q); }
    };
    visit(x);
    if (r.f === ANY.f) this.unknown();
    return r;
  }
  // numbered properties a key can be, null for other keys
  indexes(x, k) {
    if (!(k.f & NUM) || constOf(V.withFlags(k, NUM | NZ, [])) || x.protoSlot) return null;
    const out = new Set();
    for (const p of this.chain(x)) {
      if (p !== x && elemented(p)) { this.loosen(p); this.expose(x); return null; }
      if (p.instsSeen !== p.insts.length) {
        p.instsSeen = p.insts.length;
        p.instNames = [];
        for (const o of p.insts) for (const n of o.props.keys()) if (isNumber(n)) p.instNames.push(n);
      }
      for (const n of p.instNames) out.add(n);
      if (p.digits) for (const f of p.digits) if (f.exists) out.add(f.name);
      if (this.now) (p.numbered ??= new Set()).add(this.now);
    }
    return [ ...out ];
  }
  // past what there is room for, left to the runtime
  stretch(x, k) {
    if (!(k.f & NUM) || k.lo <= V.MAX_LENGTH) return;
    this.loosen(x);
    this.long(k);
  }
  // one of these arrays can lose elements at its end
  shortens(x) {
    if (x.shorter || this.frozen) return;
    x.shorter = true;
    x.least = 0;
    for (const n of x.askers ?? []) this.push(n);
  }
  long(k) { if (k.f & NUM && k.lo > V.MAX_LENGTH && k.hi < 2 ** 32) this.write(this.lengths, V.int(0, 2 ** 32 - 1)); }
  inExtra(x, key) {
    return x.kind === 'array' && known(x) && !this.field(x, key).exists && !isBot(this.read(x.extra)) && (x.anyText || /^(true|false|null|undefined|NaN|-|Infinity)/.test(key)) &&
      !isSymbolName(key) && ![ this.realm.ArrayPrototype, this.realm.ObjectPrototype ].some(x => x.props.has(key));
  }
  // null for any
  named(x) { return isTyped(x) && (x.kind === 'array' || !x.protoSlot && (x.kind === 'object' && x.ctor === true || x.kind === 'func')); }
  // by any name, reading only
  readable(x) { return this.named(x) || isTyped(x) && x.kind === 'object' && !x.protoSlot; }
  wild(x, key) { return x.extra !== null && x.kind !== 'array' && !(key === 'prototype' && V.hasPrototype(x)) && V.canBe(x.facts, key) && (x.anySymbol || !isSymbolName(key)); }
  anyAccessor(x, k, get, set) {
    this.expose(x);
    if (!x.anyAccess) {
      x.anyAccess = { getter: new Slot(x.name + '[get ?]'), setter: new Slot(x.name + '[set ?]') };
      for (const n of x.askers ?? []) this.push(n);
      for (const f of x.fields.values()) for (const n of f.readers) this.push(n);
      for (const s of [ x.anyAccess.getter, x.anyAccess.setter ]) { s.loose = s.keep = s.deep = true; s.leaked = x.leaked; }
    }
    this.setAny(x, UNDEF, k, true);
    this.write(x.anyAccess.getter, get);
    this.write(x.anyAccess.setter, set);
  }
  // accessors of an object that names only known at runtime can be. the runtime knows those of the language
  accessible(p) {
    const program = s => { const v = this.read(s); return v.f & O || v.o.some(y => y.kind !== 'native'); };
    if (p.realm && p.fieldsOf !== p.insts.length) {
      p.fieldsOf = p.insts.length;
      for (const o of p.insts) for (const [ n, { get, set } ] of o.props) if (get && !get.native || set && !set.native) this.field(p, n);
    }
    return p.accessors ? [ ...p.fields.values() ].filter(f => f.accessor && !isPrivate(f.name) && (!p.realm || program(f.getter) || program(f.setter))) : EMPTY;
  }
  setters(x, v) {
    const call = f => { if (isBot(f)) this.throws('TypeError'); else this.callBack(f, objOf(x, x.single), [ v ]); };
    for (const p of this.chain(x)) {
      this.asking(p);
      if (p.anyAccess) { const f = this.read(p.anyAccess.setter); if (!isBot(f)) call(f); }
      for (const f of this.accessible(p)) { this.expose(x); call(this.read(f.setter)); }
      // what is above can have others
      if (this.protosOf(p) === null || p !== x && p.loose && !p.realm && !known(p)) { this.fromAnything(objOf(x, x.single)); this.escape(v); }
    }
  }
  // `defined`: takes the place of accessors as well
  setAny(x, v, k, defined = false) {
    if (x.closed) this.expose(x);
    if (!defined && x.kind !== 'object' && (v.f & (O | N) || v.o.length) && V.canBe(V.keyFacts(k), '__proto__')) this.strayed = true;
    this.alters(x, null, k);
    if (x.loose) this.throws('TypeError'); else this.asking(x);
    if (x.kind === 'array') {
      this.shortens(x);
      const facts = x.facts & V.keyFacts(k);
      if (!x.anyText || facts !== x.facts) {
        x.anyText = true;
        x.facts = facts;
        for (const n of [ ...x.extra.readers, ...x.enumerated ?? [] ]) this.push(n);
        for (const f of x.fields.values()) for (const n of f.readers) this.push(n);
      }
      if (!defined) this.setters(x, v);
      this.write(x.elem, join(v, UNDEF)); this.write(x.extra, v);
      for (const f of x.fields.values()) if (f.exists && V.canBe(facts, f.name)) this.write(f, v);
      return;
    }
    if (defined) this.asking(x); else this.setters(x, v);
    // the first version already handles the known names
    if (this.frozen && !x.extra) return;
    const facts = x.facts & V.keyFacts(k);
    const symbols = !x.anySymbol && (k.f & (SYM | O)) !== 0;
    if (symbols) x.anySymbol = true;
    if (!x.extra || facts !== x.facts || symbols) {
      if (!x.extra) {
        x.extra = new Slot(x.name + '[?]');
        x.extra.cls = x;
        if (x.leaked) this.looseSlot(x.extra);
        for (const n of x.numbered ?? []) this.push(n);
      }
      x.facts = facts;
      x.anyName = !(facts & V.SIMPLE);
      if (x.enumerated) for (const n of x.enumerated) this.push(n);
      for (const f of x.fields.values()) for (const n of f.readers) this.push(n);
    }
    this.write(x.extra, v);
    if (defined && x.kind === 'func') for (const n of [ 'name', 'length' ]) if (this.wild(x, n)) this.redefined(x, n, v);
    // prototype of functions stays as it is
    for (const f of x.fields.values()) if (f.exists && (defined || !(f.accessor && isBot(f.av))) && this.wild(x, f.name)) this.write(f, v);
  }
  namesOf(x, k) {
    if (!constOf(k) && this.chain(x).some(p => p.extra)) return null;
    const numbered = this.indexes(x, k), out = this.keyStrings(numbered === null ? k : V.without(k, NUM | NZ));
    return out && numbered ? [ ...numbered, ...out ] : out;
  }
  keyStrings(k) {
    if (k.f & (O | SYM | ARGS) || k.o.length) return null;
    const out = k.f & S && k.s ? k.s.slice() : [];
    if (k.f & BIG) {
      const v = constOf(V.withFlags(k, BIG, []));
      if (!v) return null;
      out.push(String(v.v));
    }
    if (k.f & S && !k.s) return null;
    if (k.f & NUM) {
      const v = constOf(V.withFlags(k, NUM | NZ, []));
      if (!v) return null;
      out.push(String(v.v));
    }
    if (k.f & U) out.push('undefined');
    if (k.f & N) out.push('null');
    if (k.f & T) out.push('true');
    if (k.f & F) out.push('false');
    return out;
  }
  copies(i) {
    if (i.op !== 'setelem') return false;
    const seen = new Set(), from = x => {
      if (seen.has(x)) return true;
      seen.add(x);
      return x.op === 'phi' ? x.a.every(from) : x.op === 'refine' ? from(x.a[0]) : x.op === 'const' || x.op === 'getelem' && x.a[1] === i.a[1];
    };
    return from(i.a[2]);
  }
  // to[k] = from[k]: what is read there when every way to the value uses the same key
  sameKey(c, i) {
    const k = i.a[1], from = [], seen = new Set();
    if (constOf(c.vals[k.id])) return null;
    let rest = BOT;
    const visit = x => {
      if (seen.has(x)) return true;
      seen.add(x);
      if (x.op === 'phi') return x.a.every((y, n) => !c.edges[x.b.first + n] || visit(y));
      if (x.op === 'refine' && x.a[0].op !== 'getelem') return visit(x.a[0]);
      if (x.op === 'getelem' && x.a[1] === k) {
        const o = c.vals[x.a[0].id];
        if (o.f & ~NIL || !o.o.every(y => known(y) && y.kind === 'object')) return false;
        from.push(...o.o);
        return true;
      }
      if (x.op !== 'const') return false;
      rest = join(rest, c.vals[x.id]);
      return true;
    };
    return visit(i.a[2]) && from.length ? { from, rest } : null;
  }
  // the object a key is an own one of, when it is from a list of these
  listedOf(c, k) {
    k = bare(k);
    if (k.op !== 'rt' || k.x.name !== 'itervalue' || k.a[0].op !== 'rt' || k.a[0].x.name !== 'getiter' || !this.plainIterators()) return null;
    const list = bare(k.a[0].a[0]);
    if (list.op !== 'callm' || list.a.length !== 2 || !LISTS_OWN.has(list.x.key)) return null;
    const o = c.vals[list.a[0].id];
    if (o.f || !o.o.length || !o.o.every(x => { const f = this.lookup(x, list.x.key); return !f.f && f.o.length === 1 && LISTS_OWN.get(list.x.key).test(f.o[0].native); })) return null;
    return bare(list.a[1]);
  }
  // o[k] with one of the own names of o: nothing above it is read
  ownElem(c, i, o, k) {
    if (constOf(k) || o.f & ~NIL || !o.o.length || this.listedOf(c, i.a[1]) !== bare(i.a[0])) return null;
    for (const x of o.o) if (this.now) (x.enumerated ??= new Set()).add(this.now);
    if (!o.o.every(x => known(x) && x.kind === 'object' && !x.deleted)) return null;
    this.escape(k);
    return o.o.reduce((r, x) => join(r, this.anyProp(x, k, true)), BOT);
  }
  listedIn(c, k, from) {
    while (k.op === 'refine') k = k.a[0];
    if (k.op !== 'getelem' || k.a[0].op !== 'forinkeys') return false;
    const v = c.vals[k.a[0].a[0].id];
    return !(v.f & (O | S)) && v.o.every(x => from.includes(x));
  }
  copyNames(c, i, o, k, { from, rest }) {
    const to = o.o, list = this.keyStrings(k);
    if (o.f & ~NIL || !to.every(x => known(x) && x.kind === 'object')) return this.setElem(c, i, o, k, c.vals[i.a[2].id]);
    const names = new Set(list ?? []), facts = V.keyFacts(k), symbols = k.o.length || k.f & (SYM | O), listed = !list && this.listedIn(c, i.a[1], from);
    for (const x of from) {
      (x.enumerated ??= new Set()).add(this.now);
      for (const y of x.insts) for (const n of y.props.keys()) this.field(x, n);
      if (!list) for (const p of this.chain(x)) {
        (p.enumerated ??= new Set()).add(this.now);
        for (const f of p.fields.values()) if (f.exists && !isPrivate(f.name) && (isSymbolName(f.name) ? symbols : (p === x || f.e || !listed) && V.canBe(facts, f.name))) names.add(f.name);
      }
    }
    for (const x of [ ...to, ...from ]) this.anyKey(x);
    let more = rest;
    for (const x of from) if (x.extra) more = join(more, this.read(x.extra));
    const not = k.f & O || k.o.length ? null : otherThan(i.a[1]);
    for (const n of names) if (!not?.has(n)) {
      let v = rest;
      for (const x of from) v = join(v, this.lookup(x, n, c, i));
      for (const x of to) this.setProp(c, i, objOf(x), n, v);
    }
    if (!list && !(isBot(more) && listed)) this.setElem(c, i, o, k, join(more, UNDEF));
  }
  setElem(c, i, o, k, v) {
    if (isBot(k) || isBot(v)) return;
    if (!this.renames && !this.copies(i)) this.renamed(k, v);
    k = this.keyOf(c, i, k);
    if (isBot(k)) return;
    this.anySymbol(o, k);
    if (!constOf(k)) for (const x of o.o) if (x.kind !== 'array') this.anyKey(x);
    if (o.f & NIL) this.throws('TypeError');
    if (o.f & O) {
      this.escape(k); this.escape(v); this.unknown();
      if (k.f === S && k.s) for (const s of k.s) this.writeName(s, v); else this.strew(k, v);
      if (!V.numberedKey(k)) this.long(v);
      if (V.canBe(V.keyFacts(k), '__proto__')) this.write(this.strayKeys, ANY);
    }
    if (o.f & (S | NUM | BOOL | BIG | SYM)) this.throws('TypeError');
    for (const x of o.o) {
      if (x.kind === 'array') {
        this.stretch(x, k);
        if (k.f & ~(NUM | NZ | NIL | BOOL) || k.o.length) {
          this.stretch(x, v);
          if (x.leaked) this.escape(k);
          this.setAny(x, v, k);
          x.stored = true;
          continue;
        }
        // one with a layout has no room for as many
        if (k.f & ~(I | NZ) || k.lo < 0 || k.hi >= 2 ** 32 - 1 && (this.asking(x), x.loose)) this.write(x.extra, v);
        if (!(k.f & NUM)) continue;
        this.write(x.elem, v);
        if (i.x !== 'sure' && (x.resized || !(k.hi < x.least))) { this.write(x.elem, UNDEF); x.grows = true; } else if (x.least) this.asking(x);
        x.stored = true;
        continue;
      }
      if (x.kind === 'host' && x.type in V.ELEMENTS && !(k.f & ~(NUM | NZ | U)) && !k.o.length && !(v.f & (V.holdsBigs(x.type) ? ~BIG : O | BIG | SYM)) && !v.o.length) continue;
      const names = x.loose && !x.realm && !known(x) ? null : this.keyStrings(k);
      if (names === null) {
        this.stray(x, k);
        if (this.named(x) || x.loose && known(x)) { this.setAny(x, v, k); continue; }
        if (known(x)) { this.expose(x); this.setAny(x, v, k); continue; }
        if (x.realm && x !== this.global) this.nameAny(x, v, k);
        if (x.realm && x.kind === 'native') { this.escape(k); this.setNative(x, v, k); continue; }
        this.loosen(x); this.escape(k); this.escape(v);
        if (!x.realm && x.kind !== 'object') this.strew(k, v); // that is only asked for other kinds
        continue;
      }
      for (const s of names) this.setProp(c, i, objOf(x), s, v);
    }
  }

  // methods of the language are taken not to be replaced this way, unless it is clear on which object
  nameAny(x, v, k = STRING) {
    const facts = x.facts & V.keyFacts(k), rewrites = !x.some;
    if (!x.anyName || facts !== x.facts || rewrites !== x.rewrites) {
      x.anyName = true;
      x.facts = facts;
      x.rewrites = rewrites;
      for (const n of [ ...x.askers ?? [], ...x.enumerated ?? [] ]) this.push(n);
    }
    this.giveWild(k, v, x);
    this.seeWild(x);
  }
  setNative(x, v, k) {
    // functions there can be called, other objects just come back
    for (const y of v.o) if (y.kind === 'func') this.loosen(y);
    this.giveWild(k, v, x);
    this.seeWild();
  }

  awaited(o) {
    if (o.value) return this.settle(this.read(o.value));
    if (o.leaked && !o.realm && o.kind === 'object' || o.kind === 'host') { if (o.gives) this.loosen(o); this.unknown(); return ANY; }
    const none = t => t.f === U && !t.o.length;
    if (none(this.lookup(o, 'then'))) {
      // the runtime looks for it too, also where no prototype leads to it
      if (!none(this.lookup(this.clsOf(this.realm.ObjectPrototype), 'then'))) this.expose(o);
      return objOf(o, o.single);
    }
    this.loosen(o);
    this.unknown();
    return ANY;
  }
  // whether awaiting gives it back as it is
  thenless(v) {
    return !(v.f & O) && v.o.every(o => {
      if (o.value || o.kind === 'host' || o.leaked && !o.realm && o.kind === 'object') return false;
      const t = this.lookup(o, 'then');
      return t.f === U && !t.o.length;
    });
  }
  // nobody can tell if a promise that is only awaited was ever made
  plainPromises() {
    if (!this.untouched()) return false;
    const { f, o } = this.lookup(this.clsOf(this.realm.PromisePrototype), 'constructor');
    return !f && o.length === 1 && o[0].native === 'Promise';
  }
  settle(v) {
    let r = v.f & O ? ANY : V.withFlags(v, -1, []);
    for (const o of v.o) r = join(r, !o.value ? this.awaited(o) : this.follows(o) ? ANY : this.settling?.has(o) ? BOT : this.settleOnce(o));
    return r;
  }
  // whether a promise has a then of its own, which gets called when another is resolved with it
  follows(o) {
    const t = this.lookup(o, 'then');
    if (!t.f && t.o.length === 1 && t.o[0].native === 'Promise.prototype.then') return false;
    this.loosen(o);
    this.unknown();
    return true;
  }
  settleOnce(o) {
    this.settling ??= new Set();
    this.settling.add(o);
    const r = this.settle(this.read(o.value));
    this.settling.delete(o);
    return r;
  }
  // what awaiting it can throw: the reasons of promises and of those they were resolved with
  whys(v) {
    let r = v.f & O ? ANY : BOT;
    for (const o of v.o) {
      if (!o.value) { const t = this.lookup(o, 'then'); if (t.f !== U || t.o.length) r = join(r, ANY); }
        else if (this.follows(o)) r = ANY;
        else if (this.failing.has(o)) this.throws('TypeError'); // resolved with itself
        else {
          this.failing.add(o);
          r = join(r, join(this.read(o.reason), this.whys(this.read(o.value))));
          this.failing.delete(o);
        }
    }
    return r;
  }

  // c: whose list it is when it isn't made
  iterated(v, at, c) {
    let r = BOT;
    if (v.f & ARGS) {
      // arguments have an iterator of their own
      if (c.fn.rest !== null && this.goneOver()) return this.needsList(c);
      if (at !== undefined) return c.any ? join(this.read(c.list[0]), UNDEF) : at < c.list.length ? this.read(c.list[at]) : UNDEF;
      return c.list.reduce((r, s) => join(r, this.read(s)), BOT);
    }
    if (at !== undefined && !(v.f & ~NIL) && v.o.length && v.o.every(x => x.at && !this.goneOver(x))) {
      if (v.f) this.throws('TypeError');
      return v.o.reduce((r, x) => join(r, this.nth(x, constAV(at))), BOT);
    }
    if (at !== undefined) r = UNDEF;
    if (v.f & O) { this.unknown(); r = ANY; }
    if (v.f & S) r = join(r, STRING);
    if (v.f & ~(S | O)) this.throws('TypeError');
    for (const o of v.o) {
      if (o.iter !== null) { this.withdraw(o.iter); continue; }
      if (V.isWalked(o) && this.goneOver(o)) { this.loosen(o); this.unknown(); r = join(r, ANY); }
        else if (V.isWalked(o)) r = join(r, this.stepped(o));
        else if (o.gives && !o.leaked && this.plainIterators()) { this.resumes(o); r = join(r, this.read(o.gives)); }
        else if (!this.iterates(o)) { if (o.kind !== 'native') this.expose(o); this.throws('TypeError'); }
        else { this.loosen(o); this.unknown(); r = join(r, ANY); }
    }
    return r;
  }
  // whether there can be something to go over it with
  iterates(o) {
    if (o.kind === 'native') return this.field(o, this.ITERATOR).exists || !isBot(this.wildAt(this.ITERATOR)) || !V.constOf(this.lookup(this.clsOf(this.realm.FunctionPrototype), this.ITERATOR));
    return !known(o) && !isKnownPromise(o) || this.contains(o, this.ITERATOR) !== false;
  }
  // what comes from going over it, how: as keys(), values() or entries() do
  stepped(o, how = o.type === 'Map' ? 'entries' : 'values', node = null) {
    let key = LENGTH, value;
    if (o.kind === 'array') value = this.read(o.elem);
      else if (o.type in V.ELEMENTS) { value = V.ELEMENTS[o.type].av; this.throws('TypeError'); }
      else {
        this.asking(o);
        key = o.leaked ? ANY : this.read(o.held);
        value = o.type === 'Set' ? key : o.leaked ? ANY : this.read(o.kept);
        node = o.pairsAt ??= { _site: undefined };
      }
    return how === 'entries' ? pairs(this, node, key, value) : how === 'keys' ? key : value;
  }
  // whether an object is one of these when its class extends one
  isOneOf(x, ...types) {
    return x.kind === 'object' && x.leaked && this.chain(x).some(p => this.protosOf(p) === null || p.single && types.some(t => p.single === this.realm[t + 'Prototype']));
  }
  // whether only one loop, pattern, spread or Array.from goes over what a call gives, soon: the one right after it
  onlyWalked(c, i, soon = true) {
    const [ u ] = i.uses;
    if (i.uses.length !== 1 || u.a.at(-1) !== i) return false;
    if (u.op === 'rt' ? u.x.name !== 'getiter' && u.x.name !== 'pushall' : !isFrom(u) || this.node(c.general ?? c, u).all === false) return false;
    const { ins } = i.b, next = ins[ins.indexOf(i) + 1];
    return !soon || next === u || next.op === 'array' && next === u.a[0] && ins[ins.indexOf(next) + 1] === u;
  }
  // keys(), values() and entries() like that need no iterator
  walks(c, i, o) {
    const { key } = i.x;
    if (key !== 'keys' && key !== 'values' && key !== 'entries' || i.a.length > 1 || !this.onlyWalked(c, i)) return false;
    return !(o.f & ~NIL) && o.o.length > 0 && o.o.every(x => {
      if (!V.isWalked(x)) return false;
      const f = this.lookup(x, key);
      return !f.f && f.o.length === 1 && f.o[0].native === `${x.type ?? 'Array'}.prototype.${key}`;
    }) && this.plainIterators();
  }
  // Array.from(v) that does what [ ...v ] does
  takesAll(c, i, o, v) {
    if (!isFrom(i)) return false;
    const n = this.node(c.general ?? c, i);
    if (this.frozen || c.general || n.all === false) return n.all === true;
    const own = this.clsOf(this.realm.globals.get('Array')), f = this.lookup(own, 'from');
    n.all = !o.f && o.o.length === 1 && o.o[0] === own && !f.f && f.o.length === 1 && f.o[0].native === 'Array.from' &&
      !(v.f & ~(NIL | S)) && v.o.every(x => x.kind === 'array' ? known(x) : V.isWalked(x) || x.gives && !x.leaked);
    if (!n.all) this.push(this.node(c, i.a[1]));
    return n.all;
  }
  // objects with an iterator of their own are iterated by what it makes: which ones and all that is iterated then. null when none are or more has to be known
  opens(c, i, v) {
    const own = v.o.filter(x => isTyped(x) && (x.kind !== 'array' || this.has(x, this.ITERATOR)));
    if (!own.length) return null;
    let made = BOT;
    for (const [ o, f ] of this.methods(c, V.withFlags(v, 0, own), this.ITERATOR, i)) {
      if (f.f & ~NIL || !f.o.every(x => x.kind === 'func')) return null;
      made = join(made, this.invoke(c, i, f, o, [], []));
    }
    if (made.f || !made.o.every(x => x.gives)) return null;
    const all = own.length === v.o.length && !(v.f & ~NIL);
    if (all && v.f) this.throws('TypeError');
    return { own, all, av: all ? made : join(V.withFlags(v, ~0, v.o.filter(x => !own.includes(x))), made) };
  }
  // whether going over x runs an iterator of the program whose objects have a layout. later: when that isn't known yet
  ownSteps(c, i, v, x, later = false) {
    if (!isTyped(x) || x.kind === 'array' && !this.has(x, this.ITERATOR)) return false;
    this.asking(x);
    let made = BOT;
    for (const [ o, f ] of this.methods(c, V.withFlags(v, 0, [ x ]), this.ITERATOR, i)) {
      if (isBot(f)) continue;
      if (f.f & ~NIL || !f.o.length || !f.o.every(x => x.kind === 'func')) return false;
      made = join(made, this.invoke(c, i, f, o, [], []));
    }
    if (isBot(made)) return later;
    for (const x of made.o) this.asking(x);
    return !(made.f & O) && made.o.every(x => {
      if (!isTyped(x) || x.gives) return false;
      const end = this.lookup(x, 'return');
      return !end.o.length && !(end.f & ~U);
    });
  }
  // what tells whether the loop i goes over such an object, null when it can't
  tellsOwn(i) { return i.op === 'rt' && (i.x.name === 'getiter' ? i.a[1] : i.x.name === 'pushall' && i.a[2]) || null; }
  // what i goes over itself. an object is left out until it's known what it is
  overOf(c, i, v) {
    const is = this.tellsOwn(i), n = is && c.nodes[is.id];
    return n?.own && v.o.some(x => n.own.includes(x) || !n.of.includes(x)) ? V.withFlags(v, -1, v.o.filter(x => !n.own.includes(x) && n.of.includes(x))) : v;
  }
  // the function is built again with the calls that going over such an object is. what a call spreads is a list then, also of a generator
  renews(c, i, v) {
    const fn = this.textOf(c, i), rt = i.op === 'rt', node = rt ? i.x.node : i.x.node.arguments?.at(-1);
    if (!node || this.tellsOwn(i) || this.frozen || !(fn === c.fn ? c.ssa : this.ssaOf(fn)).kept) return false;
    if (node._owns === undefined && !v.o.some(x => this.ownSteps(c, i, v, x, !rt)) && (rt || !this.opens(c, i, v))) return false;
    node._owns = this.ITERATOR;
    this.renewing.add(fn);
    return true;
  }
  // yield* is a loop that gives each as long as all it goes over does the same whatever next(), throw() and return() are given
  yieldsEach(c, i, v) {
    const { node } = i.x, loop = i.op === 'rt', fn = this.textOf(c, i);
    if (node?.type !== 'YieldExpression' || isBot(v) || !loop && (this.frozen || node._each === false || !(fn === c.fn ? c.ssa : this.ssaOf(fn)).kept)) return false;
    const each = !(v.f & ~(S | NIL)) && !(v.f & S && this.iteratorChanged(this.clsOf(this.realm.StringPrototype))) && this.plainIterators('throw') &&
      v.o.every(x => x.gives ? !x.sent && !x.leaked : V.isWalked(x) ? !this.goneOver(x) : x.iter !== null && x.iter.cls === x);
    if (each === loop) return false;
    if (this.frozen) throw new NoClone('yield* over others');
    node._each = each;
    if (!each) node._owns = undefined;
    this.renewing.add(fn);
    return true;
  }
  // the function i was built from
  textOf(c, i) { return c.fn.part && i.b.left ? c.fn.part : c.fn; }
  renew() {
    const some = new Set(this.renewing), was = new Map(), { rest } = this;
    this.renewing.clear();
    for (const fn of this.ssas.keys()) if (fn.part && some.has(fn.part)) some.add(fn);
    for (const fn of some) {
      const s = this.ssas.get(fn);
      if (!s) continue;
      was.set(fn, s);
      this.programSize -= s.instrs.length;
      CODE.delete(fn);
      this.ssas.delete(fn);
      this.trials.delete(fn);
    }
    for (const [ fn, s ] of was) keepSites(s, this.ssaOf(fn, fn === this.root ? rest : undefined));
    for (const c of new Set(this.clones.values())) if (was.has(c.fn) && !c.dropped) {
      const old = Object.assign(Object.create(Clone.prototype), c, { dropped: true });
      for (const n of c.nodes) if (n) n.c = old;
      this.cloned -= c.ssa.instrs.length;
      c.starts(this.ssaOf(c.fn));
      c.sees = c.told = c.asks = c.caught = null;
      this.cloned += c.ssa.instrs.length;
      if (c.awake || c === this.main) this.enter(c);
    }
    // nothing asks what was there before
    const leave = l => { if (l) for (const n of l) if (n?.c.dropped) l.delete(n); };
    for (const x of slots) { if (x.readers.size) leave(x.readers); leave(x.writers); }
    for (const c of new Set(this.clones.values())) leave(c.callers);
    for (const x of this.classes) {
      if (x.lent) for (const n of x.lent.keys()) if (n.c.dropped) x.lent.delete(n);
      if (x.callers?.size) { leave(x.callers); if (!x.callers.size) this.unused.add(x); }
    }
    leave(this.empties); leave(this.walkers); leave(this.overNatives);
    for (const n of this.pairs.keys()) if (n.c?.dropped) this.pairs.delete(n);
    for (const [ i, { fn } ] of this.unsets) if (was.has(fn)) this.unsets.delete(i);
  }
  goneOver(o) {
    if (o?.kind === 'host') return this.has(o, this.ITERATOR) || this.chain(o).some(p => p.realm && this.iteratorChanged(p));
    const all = this.field(this.clsOf(this.realm.ArrayPrototype), this.ITERATOR);
    this.read(all);
    if (all.exists || this.noIterator) this.ownIterators = true;
      else if (!o || !this.has(o, this.ITERATOR)) return false;
    this.escape(all.av);
    return true;
  }
  iteratorChanged(p) {
    const f = this.field(p, this.ITERATOR);
    this.read(f);
    this.escape(f.av);
    return f.exists || p.deleted?.has(this.ITERATOR) === true;
  }
  asking(o) { if (this.now && (!this.frozen || this.quiet === 1)) (o.askers ??= new Set()).add(this.now); }
  helper(c, i, v) {
    const { name } = i.x;
    if (v.some(x => x instanceof AV && isBot(x))) return BOT;
    switch (name) {
      case 'own': {
        const n = this.node(c, i), { o } = v[0], own = o.filter(x => this.ownSteps(c, i, v[0], x, true));
        if (own.length !== n.own?.length || o.length !== n.of.length || own.some(x => !n.own.includes(x)) || o.some(x => !n.of.includes(x))) { n.own = own; n.of = o; for (const u of i.uses) this.push(this.node(c, u)); }
        return !own.length ? V.FALSE : own.length === v[0].o.length && !v[0].f ? V.TRUE : BOOLEAN;
      }
      case 'isobject': if (v[0].f & ~O) this.throws('TypeError'); return;
      case 'getiter': case 'asynciter': {
        if (name === 'getiter' && (this.yieldsEach(c, i, v[0]) || this.renews(c, i, v[0]))) return;
        const cls = this.keyed(`iter ${this.place(c, i)} ${c.id}`, () => {
          const x = this.newCls('iter', null, 'iter');
          x.over = new Slot('over');
          x.owner = c;
          return x;
        });
        if (name === 'asynciter') { this.escape(v[0]); this.write(cls.over, OBJECT); } else {
          const from = this.overOf(c, i, v[0]), over = this.opens(c, i, from)?.av ?? from;
          if (i.a.length > 1 && isBot(from)) return BOT;
          this.write(cls.over, over);
          this.iterated(over, undefined, c);
        }
        return objOf(cls);
      }
      case 'iterstep': this.iterated(this.read(v[0].o[0].over), undefined, c); return BOOLEAN;
      case 'itervalue': return this.iterated(this.read(v[0].o[0].over), undefined, c);
      case 'iternext': return this.iterated(this.read(v[0].o[0].over), i.x.at, c);
      case 'iterrest': {
        const cls = this.arrayAt(this.nodeOf(i));
        this.write(cls.elem, this.iterated(this.read(v[0].o[0].over), undefined, c));
        return objOf(cls);
      }
      case 'iterclose': return;
      case 'asyncnext': case 'asyncclose': this.unknown(); return ANY;
      case 'asyncdone': return BOOLEAN;
      case 'objspread': {
        if (isBot(v[0]) || isBot(v[1])) return;
        const n = this.node(c, i), from = n.general ? null : this.copied(v[1]);
        for (const x of v) for (const o of x.o) if (known(o)) this.asking(o);
        // it takes the place of an accessor
        const replaces = (x, k) => { const f = this.field(x, k); this.read(f); return f.accessor; };
        if (from && !v[0].o.some(x => x.accessors && from.some(([ , names ]) => names.some(k => replaces(x, k))))) {
          for (const [ x, names ] of from) for (const k of names) this.define(v[0], k, this.ownValue(c, i, v[1], x, k), true);
          return;
        }
        if (!n.general) { n.general = true; this.push(n); }
        if (!this.copyAll(v[0], v[1])) { this.escape(v[0]); this.escape(v[1]); this.unknown(); }
        return;
      }
      case 'setproto':
        if (this.reparent(v[0], v[1], true)) return;
        this.escape(v[0]); this.escape(this.lend(v[1], true)); this.unknown(); return;
      case 'objrest': {
        const n = this.node(c, i), but = v.slice(1).map(k => k.sym ? null : constOf(k)), sure = but.every(k => k !== null);
        const from = n.general || v[0].f & ~NIL || !sure ? null : this.copied(v[0]);
        if (from) {
          let r = BOT;
          for (const [ x, names ] of from) {
            const cls = this.restCls(i, x);
            for (const k of names) if (!but.some(b => String(b.v) === k)) this.define(objOf(cls), k, this.ownValue(c, i, v[0], x, k), true);
            r = join(r, objOf(cls));
          }
          return r;
        }
        if (!n.general) { n.general = true; this.push(n); }
        for (const o of v[0].o) if (known(o)) this.asking(o);
        const cls = this.siteCls('object', this.nodeOf(i), this.realm.ObjectPrototype, 'rest');
        cls.from = cls;
        if (sure && this.copyAll(objOf(cls), V.withFlags(v[0], ~NIL))) {
          for (const b of but) this.lacks(this.field(cls, String(b.v)));
          return objOf(cls);
        }
        for (const x of v) this.escape(x);
        this.unknown();
        return OBJECT;
      }
      case 'intrinsic': if (/^__Porffor_(setFatalHook|promise_setRejectionHook)$/.test(i.x.callee.name)) {
        // called with what nothing catches, promises can also be made by natives without a model
        const of = i.x.callee.name === '__Porffor_setFatalHook' ? null : this.read(this.promises), why = of ? this.whys(of) : this.read(this.main.thrown);
        this.callBack(v[0], UNDEF, [ join(why, this.read(this.thrown)), ...of ? [ join(of, OBJECT) ] : [] ]);
        return UNDEF;
      }
      if (i.x.callee.name === '__Porffor_proxy_shown') {
        this.targetsShown = true;
        for (const x of this.targets) this.escape(objOf(x, x.single));
      }
      if (i.x.callee.name === '__Porffor_promise_setIdleHook') {
        const { rejecting } = this;
        this.rejecting = this.idle;
        this.callBack(v[0], UNDEF, []);
        this.rejecting = rejecting;
        return UNDEF;
      }
        if (i.x.callee.name === '__Porffor_module_namespace' && v[1].o.length === 1 && !v[1].f && known(v[1].o[0])) {
        // a namespace: names of exports, each with a getter
        const [ from ] = v[1].o, x = this.keyed(`namespace ${c.fn.id} ${this.place(c, i)}`, () => this.newCls('object', null, 'namespace'));
        x.alloc = true;
        for (const o of from.insts) for (const k of o.props.keys()) this.field(from, k);
        (from.enumerated ??= new Set()).add(this.now);
        for (const f of [ ...from.fields.values() ]) if (f.accessor) this.writeField(this.field(x, f.name), this.callBack(this.read(f.getter), UNDEF, []), true);
        this.writeField(this.field(x, this.TAG), STRING, true);
        this.expose(x);
        this.expose(from);
        for (const y of v[0].o) this.expose(y);
        this.escape(v[2]);
        this.unknown();
        return objOf(x);
      }
      for (const x of v) this.escape(x); this.unknown(); return gives(this, i, resultOf(this, i.x.callee.name ?? '') ?? null, UNDEF, v);
      case 'tokey': {
        const k = constOf(v[0]);
        if (v[0].sym) return v[0];
        if (k) return constAV(String(k.v));
        if (v[0].f === S && !v[0].o.length) return v[0];
        if (v[0].o.length || v[0].f & O) { this.escape(v[0]); this.unknown(); }
        return v[0].f & (SYM | O) || v[0].o.length ? new AV(S | SYM) : STRING;
      }
      case 'defelem': case 'defmethod': {
        const k = v[1].sym ? { v: symbolName(v[1].sym) } : constOf(v[1]);
        if (k && !/^\d/.test(k.v)) {
          if (name === 'defelem') this.define(v[0], String(k.v), v[2], true); else this.method(v[0], { key: String(k.v), kind: i.x.kind, e: !!i.x.e }, v[2]);
        } else this.defineAny(v[0], v[1], v[2], name === 'defmethod' && i.x.kind);
        return;
      }
      case 'setname': this.titles(v[0], v[1], i.x.prefix); return v[0];
      case 'room': { const cls = this.arrayAt(i.x.node); cls.elem.of = cls; this.mix(cls); return objOf(cls); }
      case 'push': for (const x of v[0].o) this.write(x.elem, v[1]); return;
      case 'revoke': return;
      case 'tablekeys': return OBJECT;
      case 'tablefirst': case 'tableforward': return LENGTH;
      case 'tablenext': return V.int(-1, LENGTH.hi);
      case 'tablekey': case 'tablevalue': return v[0].o.reduce((r, x) => {
        this.asking(x);
        return join(r, x.leaked ? ANY : this.read(name === 'tablekey' ? x.held : x.kept));
      }, v[0].f ? ANY : BOT);
      case 'gap': if (v[1].o.some(x => x.holed)) for (const x of v[0].o) { x.holed = true; this.expose(x); } return;
      case 'pushhole': for (const x of v[0].o) this.loosen(x); return; // elements written as missing stay missing
      case 'pushall': {
        if (this.renews(c, i, v[1])) return;
        const from = this.overOf(c, i, v[1]);
        if (isBot(from)) return;
        const e = this.iterated(this.opens(c, i, from)?.av ?? from, undefined, c);
        for (const x of v[0].o) this.write(x.elem, e);
        return;
      }
      case 'restargs': {
        if (c.argc !== null || c.any) return V.ARGUMENTS;
        const cls = this.arrayAt(i.x.node);
        this.write(cls.elem, this.read(c.rest));
        return objOf(cls);
      }
      case 'coercible': if (v[0].f & NIL) this.throws('TypeError'); return;
      case 'given': return;
      case 'constwrite': case 'badassign': case 'badprivate': this.throws('TypeError'); return;
      case 'setglobal': {
        const g = this.clsOf(this.realm.global);
        this.escape(v[0]);
        this.writeField(this.field(g, i.x.key), v[0]);
        if (i.x.strict) this.throws('ReferenceError');
        return;
      }
      case 'delglobal': this.loosen(this.clsOf(this.realm.global)); this.removes(this.clsOf(this.realm.global), i.x.key); return BOOLEAN;
      case 'superget': {
        const [ home, self, k ] = v, s = constOf(k);
        let r = BOT;
        if (isBot(self)) return r;
        if (home.f || !s || self.f & O) {
          this.escape(self);
          this.escape(k);
          this.unknown();
          const up = (p, seen) => {
            for (const q of this.protosOf(p) ?? []) if (!seen.has(q)) {
              seen.add(q);
              for (const f of s ? [ this.field(q, String(s.v)) ] : q.fields.values()) if (f.accessor) this.escape(this.read(f.getter));
              up(q, seen);
            }
          };
          for (const h of home.o) up(h, new Set());
          if (!s) for (const h of home.o) if (known(h)) this.expose(h);
          return ANY;
        }
        for (const h of home.o) {
          const list = this.protosOf(h);
          if (list === null || h.leaked && !h.fn?.cls && !h.late) return this.fromAnything(self);
          for (const p of list) r = join(r, this.find(p, p, String(s.v), c, i, self));
        }
        return r;
      }
      case 'superset': {
        const [ home, self, k, x ] = v, n = this.node(c, i);
        if (isBot(self) || isBot(x)) return;
        const how = this.frozen ? n.sets : n.sets = this.superSets(home, self, k);
        if (!how) { const s = constOf(k); this.overlay(s ? String(s.v) : null, x); for (const x of v) this.escape(x); this.unknown(); return; }
        const key = String(constOf(k).v);
        if (how === 'own') return this.setProp(c, i, self, key, x);
        for (const h of home.o) for (const p of this.protosOf(h)) for (const o of self.o) this.callSetter(c, i, this.accessorOn(p, key), o, x);
        return;
      }
      case 'protoget': {
        let r = v[0].f ? OBJECT : BOT;
        for (const x of v[0].o) { this.asking(x); r = join(r, this.mayMove(x) ? OBJECT : x.protoSlot ? this.read(x.protoSlot) : x.proto ? objOf(x.proto, x.proto.single) : NULL); }
        return r;
      }
      case 'thisonce': if (!(v[0].f & TDZ)) this.throws('ReferenceError'); return;
      case 'ctorret': {
        let r = v[0].f & ~O ? V.without(v[1], TDZ) : BOT;
        if (v[0].f & ~(U | O)) this.throws('TypeError');
        if (v[1].f & TDZ) this.throws('ReferenceError');
        for (const y of v[0].o) this.expose(y);
        return v[0].o.length || v[0].f & O ? join(r, V.withFlags(v[0], O)) : r;
      }
      case 'privatein': return BOOLEAN;
      case 'template': {
        const made = this.it.templates.get(i.x.node);
        if (made) return this.avOf(made);
        const cls = this.arrayAt(i.x.node);
        this.write(cls.elem, STRING);
        this.loosen(cls);
        return objOf(cls);
      }
      case 'toobject': this.escape(v[0]); return OBJECT;
      case 'import': case 'importmeta': this.unknown(); return ANY;
      case 'rawout': {
        const raw = i.a[0], { quasis, expressions } = raw.x.quasi, b = expressions[i.x.n]._b;
        if (this.realm.numeric(b)) return V.NUMBER;
        let r = BOT;
        for (let n = 0; n < expressions.length; n++) {
          if (expressions[n]._b !== b) continue;
          const next = quasis[n + 1].value.raw;
          r = join(r, c.vals[raw.a[n].id]);
          if (/^\s*=[^=]/.test(next)) { r = join(r, madeInC(quasis.slice(n + 1).map(x => x.value.raw).join('0'))); continue; }
          if (/^(\.\w+)?\s*([-+*/%|&^]|<<|>>)?=[^=]|^(\.\w+)?\s*(\+\+|--)/.test(next) || /(&|\+\+|--)\s*$/.test(quasis[n].value.raw)) r = ANY;
        }
        return r;
      }
      case 'unsupported': this.unknown(); return;
    }
    throw new Error('helper ' + name);
  }
  libraryOp(c, i) {
    switch (i.op) {
      case 'rawbin': case 'flag': return BOOLEAN;
      case 'rawdyn': {
        if (i.x !== '+') return BOOLEAN;
        const [ l, r ] = i.a.map(x => c.vals[x.id]), n = v => !v.o.length && !(v.f & ~(NUM | NZ));
        return isBot(l) || isBot(r) ? BOT : n(l) && n(r) ? V.NUMBER : PRIMITIVE;
      }
      case 'rawelem': case 'anyelem': return ANY;
      case 'libget': case 'libcall': return ANY;
      case 'intrinsic': return i.x.path === 'as' || i.x.path === 'get' || i.x.path === 'call' || /^coroutine/.test(i.x.path) || /^IR\.loadJv$/.test(i.x.path) ? ANY : /^(fast|array\.has|hasLength|isPrototype|object\.maybe)/.test(i.x.path) ? BOOLEAN : UNDEF;
    }
  }
  nodeOf(i) { return i.node ??= { start: i.id }; }
  place(c, i) { return c.ssa.sites === null ? i.id : c.ssa.sites.get(i); }

  // whether a date's number is its time: nothing was put in the way
  isTime(o, hint) {
    return hint === 'number' && o.kind === 'host' && o.type === 'Date' && this.contains(o, this.TO_PRIMITIVE) === true && (!o.leaked || isBot(this.strewnAs('valueOf'))) && this.keepsTime(o);
  }
  // the same for all dates without anything of their own, also where nothing else is known of them
  plainDates() {
    const p = this.clsOf(this.realm.DatePrototype);
    return !p.anyName && this.keepsTime(p);
  }
  keepsTime(o) {
    const f = this.lookup(o, 'valueOf'), p = this.clsOf(this.realm.DatePrototype), all = [ p, this.clsOf(this.realm.globals.get('Date')) ];
    all.forEach(x => this.asking(x));
    return !f.f && f.o.length === 1 && f.o[0].native === 'Date.prototype.valueOf' && !this.field(p, this.TO_PRIMITIVE).exists && !all.some(x => x.leaked) && this.untouched();
  }
  toPrim(c, i, o, hint) {
    if (this.isTime(o, hint)) return TIME;
    if (o.loose && !o.realm) return this.primOf(o);
    if (o.kind === 'native') return STRING;
    this.converted.add(o);
    if (this.has(o, this.TO_PRIMITIVE)) return this.primOf(o);
    const order = hint === 'string' ? [ 'toString', 'valueOf' ] : [ 'valueOf', 'toString' ];
    let r = BOT;
    for (const m of order) {
      const f = this.lookup(o, m, c, i);
      if (!f.f && f.o.length === 1 && f.o[0].native === 'Object.prototype.valueOf' || !(f.f & O) && !f.o.length) continue;
      if (!f.f) {
        let object = false;
        // the node itself and each class have their own states
        const n = this.now, { general, apart } = n ?? {};
        if (n) Object.assign(n, (n.turns ??= new Map()).get(o) ?? { general: false, apart: false });
        for (const x of f.o) {
          const v = this.invoke(c, i, objOf(x, x.single), objOf(o), []);
          if (v.o.length || v.f & O) object = true;
          r = join(r, v);
        }
        if (n) { n.turns.set(o, { general: n.general, apart: n.apart }); Object.assign(n, { general, apart }); }
        if (!object) return r;
      }
      return this.primOf(o);
    }
    this.throws('TypeError');
    return r;
  }
  // general code does it
  primOf(o) {
    this.unknown();
    const text = known(o) && !o.leaked && quiet(this, o);
    converts(this, objOf(o));
    return text ? join(o.wraps ?? BOT, STRING) : PRIMITIVE;
  }

  // the runtime has nothing for them when the program names none, what is certainly one comes from a name made at run time
  bigs(...values) { return this.realm.bigints !== false || values.some(v => v.f === BIG); }
  // a + b, null when not all of them are known
  glued(a, b) {
    const as = (a.f === S || b.f === S) && this.keyStrings(a), bs = as && this.keyStrings(b);
    if (!bs || as.length * bs.length > 32) return null;
    const all = as.flatMap(x => bs.map(y => x + y));
    if (all.length > 1) for (const x of all) this.built.add(x);
    return V.strings(all);
  }
  quotient(c, i, a, b) {
    const { from, made } = c.ssa.exact.get(i);
    if (isBot(a) || isBot(b) || (a.f | b.f) & (BIG | SYM) || made.some(x => c.vals[x.a[0].id].o.length)) return null;
    return V.quotient(V.toNumber(a), V.toNumber(b), from);
  }
  binary(op, a, b) {
    if (isBot(a) || isBot(b)) return BOT;
    if ((a.f | b.f) & (BIG | SYM | O) && !(op.length > 1 && op[1] === '=') && op !== '<' && op !== '>') {
      if ((a.f | b.f) & (SYM | O) || a.f & BIG || b.f & BIG) this.throws('TypeError');
      let r = a.f & (BIG | O) && b.f & (BIG | O) && this.bigs(a, b) ? (a.f | b.f) & O ? V.BIGINT : V.bigArith(op, a, b) : BOT;
      // usual for something that can be a string, the result is no name
      if (op === '+' && (a.f | b.f) & (S | O | ARGS)) r = join(r, this.glued(a, b) ?? V.concat(a, b));
      const p = V.withFlags(a, ~(BIG | SYM | S), []), q = V.withFlags(b, ~(BIG | SYM | S), []);
      if (op === '+' ? !isBot(p) && !isBot(q) : a.f & ~BIG && b.f & ~BIG) r = join(r, V.arith(op, V.toNumber(op === '+' ? p : a), V.toNumber(op === '+' ? q : b)));
      return r;
    }
    switch (op) {
      case '===': case '!==': case '==': case '!=': case '<': case '>': case '<=': case '>=': {
        if (op === '==' || op === '!=') for (const [ x, y ] of [ [ a, b ], [ b, a ] ]) if ((x.f & O || x.o.length) && y.f & (NUM | BOOL | S | BIG | SYM)) this.unknown();
        const r = this.secrets !== null && op.length === 3 && this.secrets.differ(a, b) ? op === '!==' : V.compare(op, a, b);
        return r === null ? BOOLEAN : r ? V.TRUE : V.FALSE;
      }
      case '+': {
        if ((a.f | b.f) & (S | ARGS)) {
          let r = this.glued(a, b);
          if (r) return r;
          r = V.concat(a, b);
          const na = V.withFlags(a, ~(S | ARGS), []), nb = V.withFlags(b, ~(S | ARGS), []);
          if (!isBot(na) && !isBot(nb)) r = join(r, V.arith('+', V.toNumber(na), V.toNumber(nb)));
          return r;
        }
      }
    }
    return V.arith(op, V.toNumber(a), V.toNumber(b));
  }

  // calls
  // functions without a layout are told apart by their code, up to this many
  callsAny(f, most = MAX_TOLD) {
    if (f.f & O) return true;
    for (const x of f.o) this.asking(x);
    // objects that are no functions are only refused
    const rest = f.o.filter(x => !isTyped(x) && !(known(x) && x.kind !== 'func'));
    return rest.length > (rest.every(x => x.kind === 'func') ? most : 1) || rest.some(x => x.kind !== 'func' && x.kind !== 'native' || x.some);
  }
  // argc: null when nobody knows how many there are
  invoke(c, i, f, thisv, args, lits, newt = UNDEF, argc = args.length) {
    if (args.some(isBot) || (isBot(thisv))) return BOT;
    let r = BOT;
    const any = this.callsAny(f);
    if (any) {
      const list = f.o.filter(x => !isTyped(x) && !uncallable(x));
      if (list.length < f.o.length) this.throws('TypeError');
      if (!(f.f & O) && list.every(x => x.kind === 'func' || x.kind === 'native' || x.bound && !x.leaked)) r = this.callKnown(list.filter(x => x.kind === 'func'), thisv, args);
        else { this.escape(f); r = this.callUnknown([ thisv, ...args ]); }
    }
    if (f.f & ~O) this.throws('TypeError');
    for (const x of f.o) {
      if (x.kind === 'native' && any) { r = join(r, generalCall(this, c, i, x.native, thisv, taken(x.native, args), false)); continue; }
      if (x.kind === 'native') { r = join(r, this.native(c, i, x.native, thisv, args, false, lits)); continue; }
      if (x.bound && !x.leaked) { r = join(r, this.callBound(x, args)); continue; }
      if (x.kind === 'host' && !uncallable(x)) { r = join(r, this.callUnknown([ thisv, ...args ])); continue; }
      if (x.kind !== 'func') { this.throws('TypeError'); continue; }
      if (any && !isTyped(x)) continue;
      if (newt === UNDEF && x.fn.cls && (x.fn.kind === 'constructor' || x.fn.kind === 'derived')) { this.throws('TypeError'); continue; }
      const t = this.cloneFor(x, thisv, argc, lits, false, args);
      r = join(r, answers(x.fn, args, this.calledWith(t, thisv, args, newt)));
    }
    return r;
  }
  calledWith(t, thisv, args, newt) {
    const n = t.rest ? +t.fn.rest : t.args.length;
    this.write(t.thisv, this.givenThis(t, thisv));
    this.write(t.newt, newt);
    for (let k = 0; k < n; k++) this.write(t.args[k], args[k] ?? UNDEF);
    if (t.rest) for (let k = n; k < args.length; k++) this.write(t.rest, args[k]);
    if (t.all) for (const v of args) this.write(t.all, v);
    return this.result(t);
  }
  // whether a version was analyzed for these values
  takes(t, thisv, args) {
    const n = t.rest ? +t.fn.rest : t.args.length, { secrets } = this;
    const has = (s, v) => secrets !== null && (secrets.is(s.av) || secrets.is(v)) ? s.av === v || isBot(v) : s.loose || V.covers(s.av, v);
    return has(t.thisv, this.givenThis(t, thisv)) && t.args.every((s, k) => k >= n || has(s, args[k] ?? UNDEF)) && (!t.rest || args.every((v, k) => k < n || has(t.rest, v))) && (!t.all || args.every(v => has(t.all, v)));
  }
  givenThis(t, v) {
    if (t.sloppy && v.f & NIL) v = join(V.without(v, NIL), this.avOf(this.realm.global));
    return t.wraps && v.f & WRAPPED ? join(V.without(v, WRAPPED), OBJECT) : v;
  }
  // e: what any number of further arguments can be
  callBack(f, thisv, args, e = BOT) {
    if (this.quiet) return ANY;
    const r = this.called(f, thisv, args, e);
    if (r.sym && this.secrets !== null) this.secrets.reveal(r.sym);
    return r;
  }
  called(f, thisv, args, e) {
    const many = !isBot(e);
    // functions of the language can call each other with each other, without an end
    const known = x => x.kind === 'func' || x.kind === 'native' && this.inner < 2 && !(many && !SPREADS.has(x.native)) || x.bound && !x.leaked;
    if (f.f & O || !f.o.every(known)) { this.escape(f); return this.callUnknown([ thisv, ...args, e ]); }
    const own = f.o.filter(x => x.kind === 'func'), at = this.now;
    for (const x of own) this.expose(x);
    return f.o.reduce((r, x) => {
      if (x.kind !== 'native') return x.bound ? join(r, this.callBound(x, args, e)) : r;
      if (!at) return ANY;
      this.inner++;
      try { return (many ? [ args, [ ...args, e, e ] ] : [ args ]).reduce((r, l) => join(r, generalCall(this, at.c, asCall(at.i), x.native, thisv, taken(x.native, l), false)), r); } finally { this.inner--; }
    }, many ? own.reduce((r, x) => join(r, this.callKnown([ x ], thisv, this.manyArgs(x.fn, args, e))), BOT) : this.callKnown(own, thisv, args));
  }
  callBound(x, args, e = BOT) {
    this.asking(x);
    if (x.bound.takes) { const v = args[0] ?? join(e, UNDEF); this.write(x.bound.takes, v); if (x.bound.settles) this.settle(v); return UNDEF; }
    // when it can be bound to itself, there is no telling how many arguments that adds
    if (x.calling) this.loosen(x);
    if (x.leaked) return this.callUnknown([ ...args, e ]);
    x.calling = true;
    try { return this.callBack(this.read(x.bound.f), this.read(x.bound.self), [ ...x.bound.args.map(s => this.read(s)), ...args ], e); } finally { x.calling = false; }
  }
  methodOf(c, i, f, recv, args, key) {
    if (f.f & O) return this.callUnknown([ recv, f, ...args ]);
    if (f.f || !f.o.length) this.throws('TypeError');
    let r = BOT;
    for (const y of f.o) {
      if (y.kind === 'object' || y.kind === 'array' || y.kind === 'regexp' || y.kind === 'error') { this.throws('TypeError'); continue; }
      const on = y.kind === 'native' && recv.o.length > 1 ? V.withFlags(recv, 0, recv.o.filter(x => this.lookup(x, key).o.includes(y))) : recv;
      r = join(r, y.kind === 'func' || y.bound && !y.leaked ? this.callBack(objOf(y), recv, args) : y.kind === 'native' ? generalCall(this, c, i, y.native, on, args, false) : this.callUnknown([ recv, objOf(y), ...args ]));
    }
    return r;
  }
  callKnown(list, thisv, args, newt = UNDEF) {
    let r = BOT;
    for (const x of list) {
      if (newt === UNDEF && x.fn.cls && (x.fn.kind === 'constructor' || x.fn.kind === 'derived')) { this.throws('TypeError'); continue; }
      const t = this.cloneFor(x, ANY, 0, null, true, args);
      this.awake(t);
      r = join(r, this.calledWith(t, thisv, args, newt));
    }
    return r;
  }
  // the general version already takes everything the dropped ones were called with
  unite(fns) {
    for (const fn of fns) {
      const per = this.perFn.get(fn);
      for (const c of per.list) if (!c.generic) c.dropped = true;
      // the one past the most versions a function gets
      if (this.modes.get(fn) === 'general') for (const c of per.shared.splice(0)) c.dropped = true;
      per.list = per.list.filter(c => c.generic);
    }
    const gone = [ ...new Set(this.clones.values()) ].filter(c => c.dropped);
    this.forget();
    this.alike();
    for (const c of gone) for (const n of c.callers) if (!n.c.dropped) this.push(n);
  }
  // general functions keep their general version, called or not
  sweep() {
    const live = new Set(), by = new Map(), all = [ ...new Set(this.clones.values()) ];
    for (const c of all) for (const n of c.callers) { let l = by.get(n.c); if (!l) by.set(n.c, l = []); l.push(c); }
    const work = all.filter(c => !c.dropped && (c === this.main || c.rooted || c.open || c.generic && c.secrets === null && c.cls.loose));
    while (work.length) {
      const c = work.pop();
      if (live.has(c) || c.dropped) continue;
      live.add(c);
      for (const x of by.get(c) ?? []) work.push(x);
    }
    for (const c of all) if (!live.has(c)) c.dropped = true;
    this.forget();
  }
  replace(change, some, changed = null) {
    for (const x of some.keys()) x.going = true;
    const has = av => { if (av instanceof AV) for (const x of av.o) if (x.going) return true; return false; };
    for (const x of slots) if (x.av.o.length && has(x.av)) { x.av = change(x.av); if (changed) for (const n of x.readers) if (!n.c.dropped) this.push(n); }
    for (const c of new Set(this.clones.values())) for (let k = 0; k < c.vals.length; k++) if (c.vals[k].o?.length && has(c.vals[k])) {
      c.vals[k] = change(c.vals[k]);
      if (changed) this.pushUsers(c, c.ssa.instrs[k]);
    }
    for (const x of some.keys()) x.going = false;
  }
  // similar arrays and objects in one variable become one kind
  gather(list) {
    if (this.frozen) return;
    const by = new Map();
    for (const x of list) if (x.alloc && known(x) && x.iter === null && !x.insts.length && !x.match && !x.protoSlot && !x.accessors && (x.kind === 'array' && (!isBot(x.elem.av) || list.length > URGENT) || x.kind === 'object' && x.keys !== undefined && !x.ctor && !x.late)) {
      const k = (x.loose ? '~' : '') + (x.kind === 'array' ? `[${x.changed || !x.at ? '' : x.at.length} ${sortOf(x.elem.av)}` : `${x.proto?.id} ${x.keys.map(k => `${k}:${x.names?.get(k) ?? ''}${sortOf(x.fields.get(k)?.av ?? BOT)}`).join()}`), l = by.get(k);
      if (l) l.push(x); else by.set(k, [ x ]);
    }
    for (const l of by.values()) {
      if (l.length < 4 || l[0].met !== 0 && l.every(x => x.met === l[0].met)) continue;
      const id = ++this.grouped;
      for (const x of l) x.met = id;
      this.crowds.push(l);
    }
  }
  // whether merging leaves few enough
  room(list, most) {
    if (this.frozen || list.length > most * 4) return false;
    this.gather(list);
    let left = list.length;
    const ids = new Set();
    for (const x of list) if (x.met !== 0) { if (ids.has(x.met)) left--; else ids.add(x.met); }
    if (left > most) return false;
    this.mergeAt = 0;
    return true;
  }
  mergeSites() {
    const into = new Map(), root = x => { while (into.has(x)) x = into.get(x); return x; };
    for (const l of this.crowds.splice(0)) for (const x of l) { x.met = 0; const p = root(l[0]), q = root(x); if (p !== q) into.set(q, p); }
    // and what Object.create made at one place from prototypes that are one class now
    const keyOf = x => x.key.replace(/ from \d+/, ' from ' + root(x.proto).id);
    for (let n = -1; into.size && n !== into.size;) {
      n = into.size;
      const first = new Map();
      for (const x of this.classes) if (x.heir && !into.has(x)) {
        const k = keyOf(x) + x.loose, y = first.get(k);
        if (y) into.set(x, y); else first.set(k, x);
      }
    }
    const same = new Map();
    for (const x of into.keys()) {
      const y = root(x);
      same.set(x, y);
      if (x.leaked) this.loosen(y); else if (x.loose) this.expose(y);
      if (x.opened) this.open(y);
      if (x.resized) y.resized = true;
      if (x.shorter) this.shortens(y); else x.shorter = true;
      if (x.rewritten) y.rewritten = true;
      if (x.grows) y.grows = true;
      if (x.stored) y.stored = true;
      if (x.strung) y.strung = true;
      if (x.anything) y.anything = true;
      if (x.anyKey) y.anyKey = true;
      if (x.strayed) y.strayed = true;
      if (x.listed) y.listed = true;
      for (const k of new Set([ ...x.fields.keys(), ...y.fields.keys() ])) {
        const f = this.field(x, k), g = this.field(y, k);
        if (f.accessor) {
          this.accessor(g);
          this.write(g.getter, f.getter.av);
          this.write(g.setter, f.setter.av);
        }
        if (f.exists !== g.exists || f.absent) this.lacks(g);
        if (f.exists && g.exists && f.listed !== g.listed || f.shown) g.shown = true;
        if (f.e === false && f.exists) g.e = false;
        if (f.exists) this.writeField(g, f.av, true);
        takeWriters(g, f);
      }
      if (x.kind === 'array') {
        if (x.at && y.at && x.at.length === y.at.length) for (let n = 0; n < x.at.length; n++) { this.write(y.at[n], x.at[n].av); takeWriters(y.at[n], x.at[n]); }
          else { this.mix(x); this.mix(y); }
        this.write(y.elem, x.elem.av, true);
        takeWriters(y.elem, x.elem);
      }
      if (x.extra && !isBot(x.extra.av)) {
        this.write(y.extra ??= Object.assign(new Slot(y.name + '[?]'), { cls: y }), x.extra.av);
        takeWriters(y.extra, x.extra);
        y.facts &= x.facts;
        y.anyName ||= x.anyName;
        y.anyText ||= x.anyText;
        y.anySymbol ||= x.anySymbol;
      }
    }
    if (!same.size) return;
    for (const [ k, x ] of this.byKey) if (same.has(x)) this.byKey.set(k, same.get(x));
    for (const x of this.classes) if (x.heir && same.has(x.proto) && !same.has(x)) {
      const k = keyOf(x);
      x.proto = same.get(x.proto);
      this.byKey.set(x.key = k, this.byKey.get(k) ?? x);
    }
    for (const c of new Set(this.clones.values())) {
      if (same.has(c.custom)) { c.dropped = true; for (const n of c.callers) if (!n.c.dropped) this.push(n); }
      for (const n of c.nodes) for (const k of [ 'makes', 'above' ]) if (n?.[k]?.some(x => same.has(x))) n[k] = n[k].map(x => same.get(x) ?? x);
    }
    this.replace(av => av.o.reduce((r, x) => join(r, objOf(same.get(x) ?? x)), V.withFlags(av, -1, [])), same, true);
    this.classes = this.classes.filter(c => !same.has(c));
    for (const c of same.keys()) this.converted.delete(c);
    // merging what they hold can have found more to merge
    this.crowds = this.crowds.map(l => l.map(x => same.get(x) ?? x));
    this.forget();
  }
  lacks(f) {
    if (f.absent) return;
    f.absent = true;
    for (const r of f.readers) this.push(r);
  }
  alike() {
    const first = new Map(), same = new Map();
    for (const c of this.classes) {
      if (c.kind !== 'func' || !c.alloc || !c.env || !c.fn) continue;
      const k = `${c.fn.id} ${this.rootEnv(c.env).id}`, x = first.get(k);
      if (!x) first.set(k, c); else if (!c.fields.size && !c.fn.constructs) same.set(c, x);
    }
    if (!same.size) return false;
    for (const [ c, x ] of same) {
      if (c.leaked) this.loosen(x); else if (c.loose) this.expose(x);
      this.byKey.set(c.key, x);
    }
    for (const c of new Set(this.clones.values())) if (same.has(c.cls) && !c.merged) c.dropped = true;
    this.replace(av => av.o.reduce((r, x) => join(r, objOf(same.get(x) ?? x)), V.withFlags(av, -1, [])), same, true);
    this.classes = this.classes.filter(c => !same.has(c));
    for (const c of same.keys()) this.converted.delete(c);
    this.forget();
    return true;
  }
  // who reads and writes what, once nothing changes
  forgetFlow() {
    for (const x of this.slots) { x.readers = NONE; x.writers = null; }
    this.slots = [];
    for (const c of this.clones.values()) for (const n of c.nodes) if (n) n.last = null;
  }
  // one word on the stack that looks like any of it would keep all of it
  release(again = false) {
    for (const c of this.clones.values()) {
      c.ssa = null;
      c.vals = [];
      c.nodes = [];
      c.args = [];
      c.callers.clear();
    }
    if (!again) for (const fn of this.ssas.keys()) CODE.delete(fn);
    this.ssas.clear();
    for (const c of this.classes) c.fields.clear();
    this.clones.clear();
    this.perFn.clear();
    this.trials.clear();
    this.byKey.clear();
    this.classes = [];
  }
  // forgets what only dropped versions make
  forget() {
    const envs = new Map(), lost = e => {
      e = this.rootEnv(e);
      let r = envs.get(e);
      if (r === undefined) envs.set(e, r = e.all.every(x => x.maker?.dropped));
      return r;
    };
    const dead = new Set(), gone = c => dead.has(c) || (c.owner ? c.owner instanceof Clone ? c.owner.dropped : dead.has(c.owner) : c.kind === 'func' && c.alloc && !!c.env && lost(c.env));
    for (let more = true; more;) {
      more = false;
      envs.clear();
      for (const c of this.classes) if (!dead.has(c) && !c.realm && gone(c)) { dead.add(c); more = true; }
      for (const c of new Set(this.clones.values())) if (!c.dropped && c.cls && dead.has(c.cls) && c.self.av.o.every(x => dead.has(x))) { c.dropped = true; more = true; }
    }
    for (const [ k, c ] of this.clones) if (c.dropped) { this.clones.delete(k); this.cloned -= c.ssa.instrs.length; }
    for (const per of this.perFn.values()) {
      per.list = per.list.filter(c => !c.dropped);
      per.shared = per.shared.filter(c => !c.dropped);
      if (per.generic?.dropped) per.generic = null;
    }
    if (dead.size) this.bury(dead);
  }
  bury(dead) {
    // a call left with one function calls it directly, which can need a version of its own
    this.replace(av => V.withFlags(av, -1, av.o.filter(x => !dead.has(x))), dead, true);
    for (const [ k, c ] of this.byKey) if (dead.has(c)) this.byKey.delete(k);
    this.classes = this.classes.filter(c => !dead.has(c));
    this.crowds = this.crowds.map(l => l.filter(x => !dead.has(x)));
    for (const c of dead) this.converted.delete(c);
  }
  result(t) {
    const { fn } = t;
    if (fn.generator) return fn.async ? OBJECT : objOf(this.keyed('host generator ' + t.id, () => {
      const g = this.newCls('host', null, 'generator');
      g.type = 'generator';
      g.gives = new Slot('yielded');
      g.sent = new Slot('sent');
      g.ends = t.ret;
      g.alloc = true;
      g.owner = t;
      return g;
    }));
    if (!fn.async) return this.read(t.ret);
    const p = this.keyed('host promise ' + t.id, () => {
      const p = this.promiseCls(t.ret, t.thrown);
      p.owner = t;
      return p;
    });
    if (p.loose) { this.looseSlot(t.ret, true); this.looseSlot(t.thrown, true); }
    this.promised(p);
    return objOf(p);
  }
  native(c, i, name, thisv, args, isNew, lits) {
    args = taken(name, args);
    if (/^(RegExp|JSON\.parse|BigInt|String\.prototype\.(match|matchAll|search))$/.test(name)) this.throws('SyntaxError');
      else if (/^(en|de)codeURI/.test(name)) this.throws('URIError');
    if (name === 'Function.prototype.call') return this.invoke(c, i, thisv, args[0] ?? UNDEF, args.slice(1), lits?.slice(1));
    const from = slicesArgs(name, thisv, args);
    if (from !== null) {
      const cls = this.arrayAt(i.x.node, 'slice');
      for (const s of c.any ? c.list : c.list.slice(from)) this.write(cls.elem, this.read(s));
      return objOf(cls);
    }
    if (name === 'Function.prototype.apply') {
      const a = args[1] ?? UNDEF, all = this.valuesIn(c, i, a, false);
      return all ? this.invoke(c, i, thisv, args[0] ?? UNDEF, all) : this.applyTo(c, i, thisv, args[0] ?? UNDEF, a);
    }
    if (name === 'Function.prototype.bind') {
      const own = this.binderFor(c, i, thisv, args);
      if (own) return this.invoke(c, i, objOf(own), thisv, args, lits);
    }
    const own = this.library(c, i, name, thisv, args, isNew);
    return own ? this.invoke(c, i, objOf(own), this.maker(name, isNew) ?? thisv, args, lits) : nativeCall(this, c, i, name, thisv, args, isNew);
  }
  // what something is made with is `this` there: the program can have others under these names
  maker(name, isNew) { return isNew || name === 'Map.groupBy' ? this.avOf(this.realm.globals.get(isNew ? name : 'Map')) : null; }
  // a builtin written out for one call, null when left to the runtime
  library(c, i, name, thisv, args, isNew = false) {
    if (!c.fn || !i || isNew !== constructs(name)) return null;
    const ctx = this.context(c);
    let key = `library ${name} ${args.length} ${c.fn.id} ${this.place(c, i)}${ctx ? ' in ' + ctx.id : ''}`;
    // for arrays that never get shorter it is another one
    const own = key + ' lasting', lasting = x => isTyped(x) && !x.shorter;
    if (this.frozen) {
      const of = (c.general ?? c).nodes[i.id]?.lasting?.get(key), f = this.byKey.get(of && thisv.o.every(x => of.has(x)) ? own : key);
      return c.nodes[i.id]?.general || f?.iter?.gone ? null : f ?? null;
    }
    const n = this.node(c, i);
    if (n.general) return null;
    const how = covers(this, name, thisv, args), of = n.lasting?.get(key);
    if (how === true && lasts(name) && thisv.o.every(lasting)) {
      if (of) for (const x of thisv.o) of.add(x); else (n.lasting ??= new Map()).set(key, new Set(thisv.o));
      key = own;
    } else if (of) {
      for (const x of thisv.o) of.delete(x);
      const f = this.byKey.get(own);
      if (![ ...of ].some(lasting) && f?.callers.delete(n) && !f.callers.size) f.retired = true;
    }
    let f = this.byKey.get(key);
    if (f?.iter?.gone) { n.general = true; return null; }
    // what one leaves to the runtime isn't written out in it again
    if (!how || how === (i.b.left?.fn ?? c.fn).written || f && f.how !== how) {
      if (/^\w*Array\.from$/.test(name) && f?.callers?.has(n)) { n.general = true; f.callers.delete(n); if (!f.callers.size) f.retired = true; }
      if (f?.iter) this.withdraw(f.iter);
      return null;
    }
    if (!f) {
      const fn = instance(key === own ? name + ' lasting' : how === true ? name : how, args.length, c.fn.unit);
      if (!fn) return null;
      const g = fn.asks >= 0 && i.op === 'callm' && name.endsWith('.' + i.x.key) ? bare(i.a[fn.asks + 1]) : null;
      if (g?.op === 'closure' && fits(g.x, this.ssaOf(g.x))) fn.part = g.x;
      f = this.keyed(key, () => this.newCls('func', this.clsOf(this.realm.FunctionPrototype), 'func_' + fn.name));
      f.fn = fn;
      f.how = how;
      f.direct = true;
      f.ctx = ctx;
      if (goes(name)) this.iterating(name, f);
    }
    (f.callers ??= new Set()).add(n);
    f.retired = false;
    if (!startOf(c, i, args)) f.direct = false;
    // a proxy can be made for any target
    for (const x of name === 'Proxy.revocable' ? args.slice(1) : [ thisv, ...args ]) for (const o of x.o) if (!o.realm) { (o.askers ??= new Set()).add(n); (o.lent ??= new Map()).set(n, f); }
    return f;
  }
  // a copy for the arrays among values little is known about, the runtime does the others
  overSome(c, i, key, o, args) {
    const n = this.node(c.general ?? c, i), name = 'Array.prototype.' + key;
    args = taken(name, args);
    if (!this.frozen) {
      const old = n.over, proto = this.clsOf(this.realm.ArrayPrototype), own = looks(this, key, args) && (!ANOTHER.test(key) || this.makesArrays(objOf(proto))) ? this.lookup(proto, key) : null;
      const fn = own && !own.f && own.o.length === 1 && own.o[0].native === name ? old?.f.fn ?? instance(name, args.length, c.fn.unit) : null;
      n.over = null;
      if (fn) {
        const ctx = this.context(c), some = this.keyed('some array', () => this.newCls('array', proto, 'array'));
        const f = this.keyed(`over ${name} ${args.length} ${c.fn.id} ${this.place(c, i)}${ctx ? ' in ' + ctx.id : ''}`, () => this.newCls('func', this.clsOf(this.realm.FunctionPrototype), 'func_' + fn.name));
        this.loosen(some);
        f.fn ??= fn;
        f.how = true;
        f.ctx = ctx;
        f.retired = false;
        (f.callers ??= new Set()).add(n);
        n.over = { f, on: join(objOf(some), V.withFlags(o, 0, o.o.filter(x => x.kind === 'array' && !isTyped(x)))) };
      } else if (old) {
        old.f.callers.delete(n);
        old.f.retired = !old.f.callers.size;
      }
    }
    if (!n.over) return BOT;
    const r = this.invoke(c, i, objOf(n.over.f), n.over.on, args);
    for (const x of r.o) this.expose(x);
    return V.withFlags(r, -1, r.o.filter(x => !x.leaked));
  }
  // what a method of texts gives for those among values little is known about, null when left to the runtime.
  // only: nothing else has one of that name
  onText(c, i, o, args) {
    const { key } = i.x, n = this.node(c.general ?? c, i), name = 'String.prototype.' + key;
    if (!(o.f & S) || args.some(x => x.f & ARGS)) return null;
    if (!this.frozen && n.text !== null) {
      const f = ON_TEXT.test(key) && !n.general ? this.lookup(this.clsOf(this.realm.StringPrototype), key) : UNDEF;
      const only = this.onlyLanguage(key, /^String\.prototype\./) && o.o.every(isTyped);
      n.text = f.f || f.o.length !== 1 || f.o[0].native !== name || !only && (MAKES_LISTS.test(key) || args.some(x => x.o.length)) ? null : { f, only };
    }
    if (!n.text) return null;
    const { general } = n, r = this.invoke(c, i, n.text.f, STRING, args, i.a.slice(1).map(litOf));
    if (!this.frozen && n.general && !general) { n.general = false; n.text = null; return null; }
    return { r, only: n.text.only };
  }
  // the function that makes the bound ones of one place, null when left to the runtime
  binderFor(c, i, f, args) {
    if (!c.fn || !i || f.o.length !== 1) return null;
    const [ x ] = f.o, given = Math.max(args.length - 1, 0), key = `bind ${x.id} ${given} ${c.fn.id} ${this.place(c, i)}${this.within(c)}`;
    let own = this.byKey.get(key);
    if (this.frozen) return c.nodes[i.id]?.general ? null : own ?? null;
    const n = this.node(c, i), all = i.op === 'callm' && i.x.key === 'bind' ? c.vals[i.a[0].id].o : f.o;
    for (const y of [ x, ...all ]) if (!y.realm) (y.askers ??= new Set()).add(n);
    // only those with a layout can be told apart
    if (n.general || f.f || all.filter(y => !isTyped(y)).length > 1 || !binds(this, x)) {
      if (own?.callers.delete(n) && !own.callers.size) own.retired = true;
      return null;
    }
    own ??= this.keyed(key, () => {
      const own = this.newCls('func', this.clsOf(this.realm.FunctionPrototype), 'func_bind');
      own.fn = binder(x.fn, given, c.fn.unit);
      own.ctx = this.context(c);
      own.callers = new Set();
      return own;
    });
    own.callers.add(n);
    own.retired = false;
    return own;
  }
  // the values of the list the call i passes on when their number is known, else null. over: they are iterated
  valuesIn(c, i, { f, o }, over) {
    // the fast version calls the same versions
    if ((c.general ?? c).nodes[i.id]?.many) return null;
    if (f === ARGS && !c.argcs) return c.list.map(s => this.read(s));
    // apply can go without a list
    if (!over && !(f & ~NIL) && !o.length) return EMPTY;
    for (const x of o) this.asking(x);
    const n = f ? 0 : o[0]?.at?.length;
    if (n && o.every(x => x.at?.length === n && isTyped(x) && !(over && this.goneOver(x)))) return Array.from({ length: n }, (_, k) => o.reduce((r, x) => join(r, this.nth(x, constAV(k))), BOT));
    if (this.now && !this.frozen) this.node(c, i).many = true;
    return null;
  }
  // any of them
  elementsOf(c, { f, o }) {
    let r = f & O ? ANY : BOT;
    if (f & ARGS) for (const s of c.list) r = join(r, this.read(s));
    for (const x of o) if (x.kind === 'array') r = join(r, this.read(x.elem)); else { this.loosen(x); r = ANY; }
    return r;
  }
  // what a call that spreads a list passes
  passed(c, i) {
    const at = LISTS[i.op], list = c.vals[i.a[at].id], first = i.a.slice(at + 1), lead = first.map(x => c.vals[x.id]), lits = first.map(litOf);
    if (isBot(list) || lead.some(isBot) || i.x.over && this.renews(c, i, list)) return null;
    const e = i.x.over ? this.iterated(list, undefined, c) : BOT;
    // going over it can need the object
    if (list.f === ARGS && (c.argc === null ? !c.any : c.fn.argsObject)) return null;
    const all = this.valuesIn(c, i, list, i.x.over);
    if (all) return { args: [ ...lead, ...all ], lits: [ ...lits, ...all.map(() => null) ] };
    return this.many(i.x.over ? e : this.elementsOf(c, list), lead, lits);
  }
  // any number of e after the lead. of: what a function gets of them
  many(e, lead = EMPTY, lits = EMPTY) {
    return { e, lead, args: isBot(e) ? lead : [ ...lead, e, e ], of: fn => {
      const args = this.manyArgs(fn, lead, e);
      return { args, lits: args.map((_, k) => lits[k] ?? null) };
    } };
  }
  manyArgs(fn, lead, e) {
    if (fn.usesArguments && !fn.argsObject) this.argsObject(fn);
    const r = [ ...lead ], n = +(fn.rest ?? fn.node.params.length);
    while (r.length < n) r.push(join(e, UNDEF));
    if (!isBot(e) && (fn.rest !== null || fn.usesArguments)) r.push(e);
    return r;
  }
  applyTo(c, i, f, thisv, list) {
    if (list.f & ~(NIL | O | ARGS)) this.throws('TypeError');
    return this.callMany(c, i, f, thisv, this.many(this.elementsOf(c, list)));
  }
  // by the runtime's own apply
  applyBack(c, i, f, thisv, list) {
    if (list.f & ~NIL || list.o.some(x => x.kind !== 'array')) return null;
    if (!list.o.length) return this.callBack(f, thisv, []);
    for (const x of [ ...f.o, ...list.o ]) if (known(x)) this.expose(x);
    return this.callMany(c, i, f, thisv, this.many(this.elementsOf(c, list)), true);
  }
  callMany(c, i, f, thisv, { e, args, lead, of }, any = this.callsAny(f)) {
    let r = BOT;
    const n = this.node(c.general ?? c, i), tells = v => { for (const x of v.o) this.asking(x); return v.o.some(isTyped) || !(v.f & O) && (v.f & ~NIL) !== 0; };
    // a version of its own would know no more than the general one
    if (!this.frozen) n.blind = ![ thisv, ...args ].some(tells);
    if (f.f & O) { this.escape(f); r = this.callUnknown([ thisv, ...args ]); }
    if (f.f & ~O) this.throws('TypeError');
    for (const x of f.o) {
      const one = objOf(x, x.single);
      if (x.kind === 'func') {
        const own = of(x.fn);
        r = join(r, (any || n.blind) && !isTyped(x) ? this.callKnown([ x ], thisv, own.args) : this.invoke(c, i, one, thisv, own.args, own.lits, UNDEF, null));
      } else if (x.some && x.native !== '*') r = join(r, generalCall(this, c, i, x.native, thisv, [ 0, 1, 2, 3 ].map(k => join(args[k] ?? UNDEF, UNDEF)), false));
        else if (SPREADS.has(x.native) || !any && !f.f && f.o.length === 1 && PRINTS.test(x.native)) for (const l of [ lead, args ]) r = join(r, (any ? generalCall : nativeCall)(this, c, i, x.native, thisv, l, false));
        else if (x.kind === 'native' && given(x.native, lead, e)) {
          this.throws('TypeError');
          for (const l of given(x.native, lead, e)) r = join(r, generalCall(this, c, i, x.native, thisv, l, false));
        }
        else if (x.bound && !x.leaked) r = join(r, this.callBound(x, lead, e));
        else if (known(x)) this.throws('TypeError');
        else r = join(r, this.callUnknown([ thisv, ...args, one ]));
    }
    return r;
  }
}

const ADDS = new Set([ 'setprop', 'setelem', 'defprop', 'defmethod', 'rt', 'call', 'callm' ]);
// finds fields and variables that can be read before they are set
const checkInit = a => {
  const found = new Set();
  const runs = new Map();
  const all = null; // every field set
  // fields that can be there, with whether they surely are
  const meet = (x, y) => {
    if (x === all || y === all) return x === all ? y : x;
    const r = new Map();
    for (const [ k, sure ] of x) r.set(k, sure && y.get(k) === true);
    for (const k of y.keys()) if (!r.has(k)) r.set(k, false);
    return r;
  };
  const sure = x => { let n = 0; for (const v of x.values()) n += +v; return n; };
  const same = (x, y) => x === y || (x !== all && y !== all && x.size === y.size && sure(x) === sure(y));

  // how a function leaves the fields of the this it constructs
  const analyze = (c, cls, before) => {
    const key = c.id + ':' + cls.id;
    let run = runs.get(key);
    if (run) {
      const m = meet(run.before, before);
      if (same(m, run.before) && (run.done || run.active)) return run.after;
      run.before = m;
      if (run.active) { run.again = true; return run.after; }
    } else runs.set(key, run = { before, after: all, active: false, done: false, again: false });
    run.active = true;
    do {
      run.again = false;
      run.after = body(c, cls, run.before);
    } while (run.again);
    run.active = false;
    run.done = true;
    return run.after;
  };
  const absent = (cls, k) => found.add(cls.key + '.' + k);
  // for classes that get gone through: what is there before a field is added, what is there before one of another class is
  // copied into it, and who added fields
  const fronts = new Map(), copied = new Map(), followed = new Set();
  const note = (map, cls, k, set) => {
    if (!cls.enumerated || !isTyped(cls)) return;
    let m = map.get(cls);
    if (!m) map.set(cls, m = new Map());
    m.set(k, meet(m.get(k) ?? all, set));
  };
  const add = (cls, set, k) => {
    if (set === all || set.get(k)) return set;
    note(fronts, cls, k, set);
    return new Map(set).set(k, true);
  };
  const escape = (cls, set) => { for (const [ k, f ] of cls.fields) if (f.exists && set !== all && !set.get(k)) absent(cls, k); };
  const spread = (cls, set, from) => {
    const r = new Map(set);
    for (const y of from.o) {
      note(copied, cls, y, set);
      for (const [ k, f ] of y.fields) if (f.exists && f.listed && !isPrivate(k) && !set.get(k)) {
        note(fronts, cls, k, set);
        r.set(k, !from.f && from.o.every(z => { const g = z.fields.get(k); return g?.exists && !g.absent && g.e !== false; }));
      }
    }
    return r;
  };
  // true in a set until a closure or a variable has the object too
  const ALONE = Symbol();
  let names = null;
  const named = () => names ??= new Set(a.classes.flatMap(x => x.accessors ? [ ...x.fields.values() ].filter(f => f.accessor).map(f => f.name) : []));
  const share = s => s === all || !s.get(ALONE) ? s : new Map(s).set(ALONE, false);
  const setters = (cls, key) => {
    const sets = new Set();
    return a.settersFor(cls, key, sets) === null ? named().has(key) : sets.size > 0;
  };

  const calls = (x, key) => {
    const f = a.field(x, key);
    return f.exists && !f.absent ? f.accessor && isBot(f.av) : a.settersFor(x, key, new Set()) === true;
  };

  const construct = (list, cls, before) => {
    if (list.some(t => t.custom !== cls && (t.fn.usesThis || t.fn.kind === 'derived') || t.fn.thisBinding?.inTry || t.fn.kind === 'derived' && t.fn['%newtarget']?.captured)) { escape(cls, before); return before; }
    return list.map(t => t.custom === cls ? analyze(t, cls, before) : before).reduce(meet);
  };
  // what those called with the object leave, coroutines run later
  const through = (list, cls, s) => {
    const after = list.map(t => {
      if (!t.fn.generator && !t.fn.async) return analyze(t, cls, s);
      analyze(t, cls, share(s));
      return share(s);
    });
    const left = after.reduce(meet, all);
    let r = s;
    if (left !== all) {
      r = new Map(s ?? []);
      for (const [ k, sure ] of left) r.set(k, sure || r.get(k) === true);
    }
    return after.every(x => x !== all && x.get(ALONE)) ? r : share(r);
  };
  // made where the object is known
  const has = (t, cls) => t.custom === cls || !t.custom && ((t.thisv.av.f & O) !== 0 || t.thisv.av.o.includes(cls));
  const inside = (fn, cls) => {
    if (fn.bound) return true;
    for (let f = fn.parent; f; f = f.parent) if (!f.arrow && (f.usesThis || f.kind === 'derived')) {
      const per = a.perFn.get(f);
      if (per && (per.list.some(t => has(t, cls)) || per.shared.some(t => has(t, cls)))) return true;
    }
    return false;
  };
  // values that can lead to the object though nothing else has any of them
  const leads = (v, cls, seen = new Set()) => (v.f & O) !== 0 || v.o.some(k => {
    if (k === cls || seen.size > 40) return true;
    if (seen.has(k) || k.realm || k.single || k.kind === 'host' || k.kind === 'native') return false;
    seen.add(k);
    return k.kind === 'func' ? inside(k.fn, cls) : [ ...k.fields.values(), k.elem, k.extra ].some(f => f && leads(f.av, cls, seen));
  });
  const holders = (c, cls, own, any) => {
    const out = new Set(own);
    for (let n = -1; n < out.size;) {
      n = out.size;
      for (const x of c.ssa.instrs) {
        const v = c.vals[x.id];
        if (!out.has(x) && v instanceof AV && (x.op === 'closure' ? any || x.x.arrow && x.x.usesThis : any && (x.op === 'getvar' || x.op === 'getmem') && x.x.scope.func === (x.b.left?.fn ?? c.fn) || x.a.some(y => out.has(y))) && leads(v, cls)) out.add(x);
      }
    }
    return out;
  };

  // a constructor returning another object, only who has this already keeps it
  const replaces = (c, v) => {
    const av = c.vals[(v.op === 'rt' && v.x.name === 'ctorret' ? v.a[0] : v).id];
    return !(av.f & ~O) && (av.f !== 0 || av.o.length > 0);
  };

  // Object.assign(x, ...) sets fields of x one by one and gives it back
  const target = x => x.op === 'callm' ? x.a[1] : x.op === 'call' ? x.a[2] : undefined;
  const calling = (c, x, name) => !c.nodes[x.id]?.general && (x.op === 'callm' ? a.methods(c, c.vals[x.a[0].id], x.x.key) : [ [ null, c.vals[x.a[0].id] ] ]).every(([ , f ]) => !f.f && f.o.length > 0 && f.o.every(t => t.native === name));
  const assigns = (c, x) => calling(c, x, 'Object.assign');

  // made: an object to follow instead of this, with the fields in first
  const body = (c, cls, before, made = null, first = null) => {
    const { ssa, fn } = c, out = new Array(ssa.blocks.length).fill(undefined), start = made ? made.b : ssa.blocks[0], ctor = !made && fn.cls && (fn.kind === 'constructor' || fn.kind === 'derived');
    let after = all, parts = null, held = null, kept = false;
    const isThis = new Set(made ? [ made ] : ownThis(ssa, fn));
    if (made) {
      parts = new Map([ [ start, new Set([ made ]) ] ]);
      for (const x of isThis) for (const u of x.uses) {
        if ((u.op === 'refine' || u.op === 'tdz') && u.a[0] === x || target(u) === x && assigns(c, u)) isThis.add(u);
        if (parts.has(u.b)) parts.get(u.b).add(u); else parts.set(u.b, new Set([ u ]));
      }
      if (!ssa.places) {
        ssa.places = new Int32Array(ssa.instrs.length); // 0 for phis
        for (const b of ssa.blocks) b.ins.forEach((x, n) => { ssa.places[x.id] = n + 1; });
      }
      for (const [ b, l ] of parts) parts.set(b, [ ...l ].sort((x, y) => ssa.places[x.id] - ssa.places[y.id]));
    } else {
      for (const x of ssa.instrs) if ((x.op === 'refine' || x.op === 'tdz') && isThis.has(x.a[0]) || isThis.has(target(x)) && assigns(c, x)) isThis.add(x);
      if (ssa.ops.has('closure') && (ssa.ops.has('setvar') || ssa.ops.has('setmem') || ssa.ops.has('makeenv'))) {
        held = holders(c, cls, isThis, false);
        // its variables have it, and so any closure can
        kept = ssa.instrs.some(x => x.op === 'makeenv' ? x.x.env.some((b, n) => b !== fn.thisBinding && held.has(x.a[n + 2])) : (x.op === 'setvar' || x.op === 'setmem') && x.x !== fn.thisBinding && held.has(x.a[1]));
        if (kept) held = holders(c, cls, isThis, true);
      }
      // a handler can come after any of it
      if (fn.hasTry) before = share(before);
    }
    const holds = (s, y) => isThis.has(y) || !made && s !== all && !s.get(ALONE) && (held ??= holders(c, cls, isThis, false)).has(y);
    for (let changed = true, once = true; changed; once = false) {
      changed = false;
      for (const b of ssa.blocks) {
        if (!c.reach[b.id]) continue;
        let s = b === start ? before : undefined;
        b.preds.forEach((p, n) => {
          if (!c.edges[b.first + n] || out[p.id] === undefined) return;
          s = s === undefined ? out[p.id] : meet(s, out[p.id]);
        });
        if (s === undefined) continue;
        // it can be thrown after anything in the try block
        if (cls.enumerated && s !== all && b.preds.some(p => p.succs[1] === b && p.ins.at(-1)?.op === 'trypush')) s = new Map([ ...[ ...cls.fields.keys() ].map(k => [ k, false ]), ...s ]);
        if (!made) for (const p of b.phis) if (p.a.some(x => isThis.has(x))) s = share(s);
        for (const x of parts ? parts.get(b) ?? EMPTY : b.ins) {
          if (x === made) { s = first; continue; }
          if (!made && (x.op === 'super' || x.op === 'superspread')) {
            const parent = c.vals[x.a[0].id], made = c.vals[x.id], l = x.op === 'superspread' ? a.passed(c, x) : superArgs(c, x);
            if (x.a.some(y => holds(s, y))) escape(cls, s);
            if (parent.f || made.f || made.o.length !== 1 || made.o[0] !== cls || !parent.o.every(f => f.kind === 'func' && f.fn.constructs) || !l) { escape(cls, s); continue; }
            s = construct(parent.o.map(f => { const { args, lits } = l.of?.(f.fn) ?? l; return a.versionFor(f, made, l.of ? null : args.length, lits, false, args); }), cls, s);
            continue;
          }
          if (!made && x.op === 'closure' && (kept || x.x.arrow && x.x.usesThis)) { s = share(s); continue; }
          const uses = x.a.some(y => holds(s, y));
          if (x.op === 'ret') {
            const other = ctor && !isThis.has(x.a[0]) && replaces(c, x.a[0]);
            if (!other) after = meet(after, uses ? share(s) : s);
            if (made ? uses : other && (uses || s !== all && !s.get(ALONE))) escape(cls, s);
            continue;
          }
          if (!uses) continue;
          const own = isThis.has(x.a[0]), key = x.x;
          switch (x.op) {
            case 'refine': case 'tdz': case 'typeof': case 'instanceof': case 'br': case 'un': continue;
            case 'rt': case 'defmethod': {
              const name = x.op === 'rt' ? key.name : '';
              if (name === 'ctorret' || name === 'thisonce' || name === 'own' || name === 'isobject') continue;
              // parts of a literal, or private methods
              if (!own || x.a.slice(1).some(y => holds(s, y)) || s === all) break;
              if (name === 'objspread') { followed.add(a.node(c, x)); s = spread(cls, s, c.vals[x.a[1].id]); continue; }
              const v = name === 'defelem' || name === 'defmethod' ? c.vals[x.a[1].id] : null, k = v ? v.sym ? symbolName(v.sym) : constOf(v)?.v : name ? undefined : key.key;
              if (typeof k !== 'string' || /^\d/.test(k)) break;
              followed.add(a.node(c, x));
              s = add(cls, s, k);
              continue;
            }
            case 'bin': if (/^[=!]==?$/.test(key) && (key.length > 2 || x.a.some(y => !(c.vals[y.id].f & ~NIL) && !c.vals[y.id].o.length))) continue; break;
            case 'object': case 'array': if (made) break; s = share(s); continue;
            case 'makeenv':
              if (key.env.every((b, n) => b === fn.thisBinding || !holds(s, x.a[n + 2]))) continue;
              if (made) break;
              s = share(s);
              continue;
            case 'setvar': case 'setmem':
              if (made) break;
              if (key === fn.thisBinding) continue;
              if (key.scope.func !== fn) break;
              s = share(s);
              continue;
            case 'getelem': { const o = c.vals[x.a[0].id], k = c.vals[x.a[1].id]; if (!own && !o.f && o.o.every(y => y.kind === 'array' && isTyped(y)) && !(k.f & ~(NUM | NZ)) && !k.o.length) continue; break; }
            // the last one for declared fields
            case 'getprop': case 'setprop': case 'defprop': {
              const get = x.op === 'getprop', o = c.vals[x.a[0].id], unset = own && s !== all && !s.get(key);
              if (!own && (o.f & O || o.o.includes(cls))) break;
              if (!get && holds(s, x.a[1])) { if (!own) break; if (made) escape(cls, s); s = share(s); }
              const list = x.op === 'defprop' ? [] : o.o.flatMap(y => a.accessors(y, key)), called = list.flatMap(f => (get ? f.getter : f.setter).av.o);
              if (list.length) {
                if (made || !own || called.some(t => t.kind !== 'func' || t.fn.arrow || s !== all && !s.get(ALONE) && inside(t.fn, cls))) break;
                const after = through(called.map(t => a.versionFor(t, o, get ? 0 : 1, undefined, false, get ? [] : [ c.vals[x.a[1].id] ])), cls, s);
                // there can be none yet
                if (o.o.every(y => calls(y, key))) s = after;
                  else {
                    if (unset && !(get && a.isUnset(c, x))) absent(cls, key);
                    s = meet(after, get ? s : add(cls, s, key));
                  }
              } else {
                // what the prototypes have is used before it is set
                if (unset && (get ? !a.isUnset(c, x) : x.op === 'setprop' && setters(cls, key))) absent(cls, key);
                if (own && !get) { followed.add(a.node(c, x)); s = add(cls, s, key); }
              }
              continue;
            }
            case 'callm': case 'call': {
              if (s !== all && isThis.has(target(x)) && x.a.filter(y => holds(s, y)).length === 1 && assigns(c, x)) {
                followed.add(a.node(c, x));
                for (const y of x.a.slice(x.a.indexOf(target(x)) + 1)) s = spread(cls, s, c.vals[y.id]);
                continue;
              }
              if (made) break;
              const from = x.op === 'callm' ? 0 : 1;
              let targets = [], ok = !(from && holds(s, x.a[0])) && (isThis.has(x.a[from]) || !holds(s, x.a[from]));
              const args = x.a.slice(from + 1).map(y => c.vals[y.id]);
              const passed = x.a.slice(from + 1).map(y => holds(s, y)), literal = x.a.slice(from + 1).map(litOf);
              const add = (f, thisv, own, args, passed, lits, argc = args.length) => {
                for (const t of f.o) {
                  if (t.kind === 'native') {
                    if (t.native === 'Function.prototype.call') add(thisv, args[0] ?? UNDEF, passed[0], args.slice(1), passed.slice(1), lits.slice(1));
                      else if (t.native === 'Function.prototype.apply') {
                        if (passed[1]) ok = false;
                        const list = args[1] ?? UNDEF;
                        const all = a.valuesIn(c, x, list, false);
                        for (const f of thisv.o) add(objOf(f), args[0] ?? UNDEF, passed[0], all ?? (f.fn ? a.manyArgs(f.fn, [], a.elementsOf(c, list)) : []), [], [], all ? all.length : null);
                      } else if (t.native === 'Function.prototype.bind' && a.binderFor(c, x, thisv, args)) { if (passed.includes(true)) s = share(s); }
                        else if (own || passed.includes(true)) ok = false;
                    continue;
                  }
                  if (t.kind !== 'func') { ok = false; continue; }
                  if (passed.includes(true)) ok = false;
                  if (own) {
                    if (thisv.o.length !== 1 || thisv.f || s !== all && !s.get(ALONE) && inside(t.fn, cls)) ok = false;
                      else targets.push(a.versionFor(t, thisv, argc, lits, false, args));
                  }
                }
              };
              const o = c.vals[x.a[0].id];
              if (x.op === 'callm') {
                if (own && s !== all && !s.get(key.key) && a.field(cls, key.key).exists) absent(cls, key.key);
                if (own && a.gotten(cls, key.key)) ok = false;
                for (const [ recv, f ] of a.methods(c, o, key.key)) add(f, recv, own, args, passed, literal);
              } else add(o, c.vals[x.a[1].id], isThis.has(x.a[1]), args, passed, literal);
              if (!ok) break;
              s = through(targets, cls, s);
              continue;
            }
          }
          escape(cls, s);
        }
        const old = out[b.id];
        if (old === undefined || !same(old, s)) { out[b.id] = s; changed = true; }
      }
      if (once && !changed) break;
    }
    return after;
  };

  // classes of what a rest pattern gives, with the fields they start with
  const rests = (c, x) => {
    const v = c.vals[x.a[0].id], but = x.a.slice(1).map(k => constOf(c.vals[k.id])?.v), by = new Map(), out = new Map();
    const one = c.nodes[x.id]?.general ? a.siteCls('object', a.nodeOf(x), a.realm.ObjectPrototype, 'rest') : null;
    for (const y of v.o) { const cls = one ?? a.restCls(x, y); by.set(cls, [ ...by.get(cls) ?? EMPTY, y ]); }
    for (const [ cls, list ] of by) {
      const s = spread(cls, new Map(but.map(k => [ String(k), true ])), V.withFlags(v, one ? -1 : 0, list));
      for (const k of but) s.delete(String(k));
      out.set(cls, s);
    }
    return out;
  };
  // from where it is made
  const follow = (c, x, cls, first) => {
    if (cls.leaked) return;
    if (x.uses.some(u => u.a[0] === x && (u.op === 'rt' || u.op === 'defprop' || u.op === 'defmethod' || u.op === 'setprop' && !first.get(u.x)) || target(u) === x && assigns(c, u))) body(c, cls, all, x, first);
      else escape(cls, first);
  };
  for (const c of a.clones.values()) for (const x of c.ssa.makes ??= c.ssa.instrs.filter(x => x.op === 'new' || x.op === 'object' || x.op === 'rt' && x.x.name === 'objrest')) {
    if (!c.reach[x.b.id]) continue;
    a.at = c;
    if (x.op === 'new') {
      for (const f of c.vals[x.a[0].id].o) {
        if (f.kind !== 'func' || !f.fn.constructs) continue;
        const cls = a.constructed(f, c, x);
        if (cls.leaked) continue;
        const t = a.versionFor(f, objOf(cls), x.a.length - 1, x.a.slice(1).map(litOf), false, x.a.slice(1).map(y => c.vals[y.id]));
        const after = construct([ t ], cls, new Map([ [ ALONE, true ] ]));
        if (after !== all) escape(cls, after);
      }
    } else for (const [ cls, first ] of x.op === 'object' ? [ [ a.siteCls('object', x.x.node, a.realm.ObjectPrototype), new Map(x.x.keys.map(k => [ k, true ])) ] ] : rests(c, x)) follow(c, x, cls, first);
  }
  for (const { c, i, general, makes } of a.empties) {
    if (c.dropped || !c.reach[i.b.id] || general) continue;
    a.at = c;
    const heirs = makes.filter(x => x.heir === i.x.node), name = heirs.length ? 'Object.create' : 'Object';
    for (const cls of heirs.length ? heirs : [ a.siteCls('object', i.x.node, a.realm.ObjectPrototype) ])
      if (calling(c, i, name)) follow(c, i, cls, new Map());
        else if (!cls.leaked) escape(cls, new Map()); // something calls it for the program
  }
  for (const c of a.classes) if (c.kind === 'object' && !c.leaked && c.key?.startsWith('object ') && !c.ctor && (c.names || !c.keys && !c.from)) escape(c, c.names ?? new Map());

  // objects list their keys in the order they got them, all of one class have to agree on it
  const follows = n => followed.has(n) || n.c.cls?.how !== undefined && [ ...n.c.cls.callers ].every(x => x.c.dropped || follows(x));
  const listed = c => c.enumerated && isTyped(c);
  // list: one class, or several that are copied into each other
  const order = list => {
    const before = new Map(), all = new Map(), l = [], placed = new Map();
    let needed = false;
    const row = names => { let p; for (const k of names) if (before.has(k)) { if (p !== undefined) before.get(k).add(p); p = k; } };
    for (const c of list) {
      a.ownFields(c);
      all.set(c, [ ...c.fields.values() ].filter(f => f.exists && !isPrivate(f.name) && !isSymbolName(f.name) && !/^(0|[1-9]\d*)$/.test(f.name)));
      for (const f of all.get(c)) before.set(f.name, new Set());
    }
    const added = (f, by = () => true) => f.writers && [ ...f.writers ].some(n => !n.c.dropped && ADDS.has(n.i.op) && by(n));
    for (const [ c, fields ] of all) {
      const later = fields.filter(f => (f.absent || found.has(c.key + '.' + f.name)) && added(f, n => !follows(n))), m = fronts.get(c);
      if (m || later.length || c.deleted || c.insts.length > 1) needed = true;
      for (const o of c.insts) row(o.props.keys());
      if (c.keys) row(c.keys);
      for (const [ y, set ] of copied.get(c) ?? EMPTY) if (!all.has(y)) row((a.keysOf(y, [], true) ?? EMPTY).filter(k => !set.get(k)));
      if (m) for (const [ k, set ] of m) if (before.has(k)) for (const [ p, sure ] of set) if (p !== k && before.has(p) && (sure || !m.get(p)?.get(k))) before.get(k).add(p);
      for (const f of later) for (const { name } of fields) if (name !== f.name) before.get(f.name).add(name);
    }
    if (!needed) return;
    const place = k => {
      if (placed.has(k)) return placed.get(k);
      placed.set(k, false);
      for (const p of before.get(k)) if (!place(p)) return false;
      placed.set(k, true);
      l.push(k);
      return true;
    };
    // set again after it was deleted
    const moves = (c, fields) => c.deleted && fields.length > 1 && fields.some(f => (c.deleted.has(null) || c.deleted.has(f.name)) && added(f));
    const right = [ ...before.keys() ].every(place);
    for (const [ c, fields ] of all) {
      c.ranked = right && !moves(c, fields);
      if (!c.ranked) { a.expose(c); continue; }
      for (const k of l) { const f = c.fields.get(k); if (f?.exists) { c.fields.delete(k); c.fields.set(k, f); } }
    }
  };
  const seen = new Map(), stack = [];
  const visit = c => {
    const at = seen.size;
    let low = at;
    seen.set(c, at);
    stack.push(c);
    for (const y of copied.get(c)?.keys() ?? EMPTY) if (listed(y)) low = Math.min(low, seen.get(y) ?? visit(y));
    if (low !== at) return low;
    const list = stack.splice(stack.indexOf(c));
    for (const x of list) seen.set(x, Infinity);
    order(list);
    return Infinity;
  };
  for (const c of a.classes) if (listed(c) && !seen.has(c)) visit(c);

  return found;
};

const checkVars = (a, found) => {
  // undefined is seen when a read can come before every write
  const need = new Set();
  for (const c of a.clones.values()) {
    for (const x of c.ssa.scopes ??= c.ssa.ops.has('newenv') ? c.ssa.instrs.filter(x => x.op === 'makeenv' || x.op === 'newenv' && !x.x.lazy) : []) if (c.reach[x.b.id]) {
      const vars = x.x.env.filter((b, n) => b.kind === 'var' && !need.has(b) && (x.op === 'newenv' || x.a[n + 2] === c.ssa.unset)), early = new Set(), seen = new Map();
      const stack = [ [ x.b, x.b.ins.indexOf(x) + 1, new Set(vars) ] ];
      while (stack.length) {
        const [ blk, from, open ] = stack.pop();
        for (let n = from; n < blk.ins.length && open.size; n++) {
          const y = blk.ins[n];
          if (y.op === 'setvar') open.delete(y.x);
          else if (y.op === 'getvar') { if (open.delete(y.x)) early.add(y.x); }
          else if (y.op === 'closure') {
            const read = y.x.outer;
            if (read) for (const b of open.size < read.size ? open : read) if (open.has(b) && read.has(b)) { open.delete(b); early.add(b); }
          }
        }
        for (const s of blk.succs) if (c.reach[s.id]) {
          if (open.size === 0) break;
          if (s.preds.length === 1 && blk.succs.length === 1) { stack.push([ s, 0, open ]); break; }
          let had = seen.get(s);
          if (!had) seen.set(s, had = new Set());
          const next = new Set();
          for (const b of open) if (!had.has(b) && !early.has(b)) { had.add(b); next.add(b); }
          if (next.size) stack.push([ s, 0, next ]);
        }
      }
      for (const b of vars) if (early.has(b)) need.add(b);
    }
  }
  for (const b of need) found.add('var ' + b.id);
};

// versions are for known arguments, larger functions get fewer
const SMALL = 60, MUCH = 2000, WIDE = 20000;
const isWide = fn => fn.node.end - fn.node.start > WIDE;
const oneVersion = (a, modes) => {
  const knows = av => av instanceof AV && av.o.some(x => isTyped(x) || x.kind === 'native' && x.native in V.ELEMENTS), tells = av => av instanceof AV && !(av.f & O) && ((av.f & ~NIL) !== 0 || av.o.length > 0);
  const given = c => c.fn.usesThis && !c.fn.arrow ? [ c.thisv, ...c.args ] : c.args;
  let found = false;
  for (const [ fn, per ] of a.perFn) {
    if (modes.has(fn) || fn.program || fn.cls && fn.constructs || fn.async || fn.generator || !per.list.length) continue;
    const own = new Set(per.list.filter(c => !c.generic)), size = per.list[0].ssa.instrs.length;
    const open = per.list.some(c => c.generic && c.cls.leaked);
    // a version of a function is one of everything in it too
    const wide = open && isWide(fn);
    if (!wide && (!own.size || size <= SMALL && own.size < 3)) continue;
    let mode;
    if (wide) mode = 'general';
    else if ([ ...own ].some(c => c.argc !== null && fn.rest !== null || c.secrets !== null || given(c).some(s => knows(s.av)))) {
      if (own.size === 1 || size * (own.size - 1) <= ([ ...own ].some(c => c.within !== null) ? 4 * MUCH : MUCH)) continue;
      mode = 'shared';
    } else if (open) {
      if (own.size === 1 && [ ...own ].some(c => given(c).some(s => tells(s.av)))) continue;
      mode = 'general';
    }
      else if (own.size > 1) mode = 'shared';
      else continue;
    modes.set(fn, mode);
    found = true;
  }
  return found;
};

// not worth telling apart when most end up in the same variables
const PASSES = new Set([ 'phi', ...COPIES ]);
const meet = (a, cls, places, written) => {
  const owner = new Map(), up = places.map((_, n) => n), size = places.map(() => 1), root = n => { while (up[n] !== n) n = up[n]; return n; };
  const has = av => av instanceof AV && av.o.includes(cls);
  for (let n = 0; n < places.length; n++) {
    const seen = new Set(), work = [ places[n] ];
    const reach = (x, passing) => {
      if (seen.has(x)) return;
      seen.add(x);
      if (!passing) {
        const o = owner.get(x);
        if (o !== undefined) {
          const p = root(o), q = root(n);
          if (p !== q) { up[q] = p; size[p] += size[q]; }
          return;
        }
        owner.set(x, n);
      }
      work.push(x);
    };
    while (work.length) {
      const x = work.pop();
      if (x instanceof Slot) { for (const r of x.readers) if (has(r.c.vals[r.i.id])) reach(r, r.i.op === 'param' || r.i.op === 'this'); continue; }
      const { c, i } = x;
      const into = node => { for (const s of written.get(node) ?? []) reach(s, s.given === true); };
      if (i.op === 'new') into(x);
      for (const u of i.uses) {
        const node = c.nodes[u.id];
        if (!node) continue;
        if (PASSES.has(u.op) && has(c.vals[u.id])) reach(node, u.op !== 'phi');
        into(node);
      }
    }
  }
  return Math.max(...size) * 2 > places.length;
};
// constructors whose objects hold different things in different places, like lists
const holders = a => {
  const places = new Map(), within = new Map(), protos = new Map(), split = new Set();
  const note = (map, k, v) => { const l = map.get(k); if (l) l.add(v); else map.set(k, new Set([ v ])); };
  for (const c of new Set(a.clones.values())) for (const x of c.ssa.instrs) if (x.op === 'new' && c.reach[x.b.id]) {
    for (const f of c.vals[x.a[0].id].o) if (f.kind === 'func' && f.fn.constructs) {
      const cls = a.constructed(f, c, x);
      note(places, maker(f), c.nodes[x.id]);
      note(protos, maker(f), cls);
      if (c.custom?.ctor) note(within, maker(f), c.custom);
    }
  }
  const mixed = (av, depth = 0) => {
    const kinds = new Set();
    for (const x of av.o) if (!x.realm) kinds.add(x.kind === 'func' ? x.fn : x);
    if (kinds.size + ((av.f & (NUM | BOOL)) !== 0) + ((av.f & S) !== 0) > 1) return true;
    return depth < 2 && av.o.some(x => x.kind === 'array' && !x.leaked ? mixed(x.elem.av, depth + 1) : x.held !== undefined && x.held !== null && (mixed(x.held.av, depth + 1) || mixed(x.kept.av, depth + 1)));
  };
  const made = new Map();
  for (const [ fn, l ] of protos) for (const cls of l) made.set(cls, fn);
  for (const [ fn, l ] of protos) for (const cls of l) if (cls.leaked ? cls.crowd : [ ...cls.fields.values() ].some(f => f.exists && !f.accessor && mixed(f.av))) split.add(fn);
  const written = new Map(), some = new Set([ ...split ].flatMap(fn => [ ...protos.get(fn) ]));
  for (const s of slots) if (s.writers && s.av.o.some(x => some.has(x))) for (const n of s.writers) { const l = written.get(n); if (l) l.push(s); else written.set(n, [ s ]); }
  for (const fn of split) if (places.get(fn).size > 1 && [ ...protos.get(fn) ].some(cls => meet(a, cls, [ ...places.get(fn) ], written))) split.delete(fn);
  for (let more = true; more;) {
    more = false;
    for (const fn of split) for (const c of within.get(fn) ?? []) { const by = made.get(c); if (by && !split.has(by)) { split.add(by); more = true; } }
  }
  // analyzing twice is only for programs these are a good part of
  return split.size * 10 > protos.size && [ ...split ].some(fn => places.get(fn).size > 1) ? split : null;
};

// [ a, b ] = [ b, a ]: an array only made for a pattern is not needed, its elements are there
const takeApart = a => {
  const byCode = new Map();
  for (const c of new Set(a.clones.values())) if (c.ssa.ops.has('array') && c.ssa.ops.has('rt')) { const l = byCode.get(c.ssa); if (l) l.push(c); else byCode.set(c.ssa, [ c ]); }
  // from the last on, for ones in others
  for (const [ ssa, l ] of byCode) for (const i of ssa.instrs.toReversed()) {
    const [ it ] = i.uses, { a: parts } = i;
    if (i.op !== 'array' || i.uses.length !== 1 || it.op !== 'rt' || it.x.name !== 'getiter' || !it.uses.every(u => u.op === 'rt' && (u.x.name === 'iternext' || u.x.name === 'iterclose'))) continue;
    if (parts.some(x => x.x === HOLE) || l.some(c => c.reach[i.b.id] && (c.vals[i.id].o.some(x => a.goneOver(x)) || parts.some(x => c.vals[x.id].f & (ARGS | TDZ))))) continue;
    for (const x of parts) x.uses = x.uses.filter(u => u !== i);
    for (const x of [ i, it, ...it.uses ]) {
      const from = x.x?.name === 'iternext' && parts[x.x.at];
      if (from) for (const u of x.uses) {
        u.a = u.a.map(y => y === x ? from : y);
        if (!from.uses.includes(u)) from.uses.push(u);
      }
      x.op = 'const';
      x.a = EMPTY;
      x.x = undefined;
      if (from) x.uses = EMPTY;
      for (const c of l) { c.vals[x.id] = UNDEF; c.nodes[x.id] = null; }
    }
    it.uses = i.uses = EMPTY;
  }
};

export default (it, root, rest) => {
  let a = understand(new Analysis(it, root, rest, null), it, root);
  const split = holders(a);
  if (split !== null) {
    a.slots = slots;
    a.forgetFlow();
    a.release(true);
    a = understand(new Analysis(it, root, rest, split), it, root);
  }
  takeApart(a);
  a.slots = slots;
  slots = null;
  return a;
};
const understand = (a, it, root) => {
  const { absent, modes } = a;
  a.standIns = new Map();
  for (const x of root.node.body) if (x._builtinShadow) {
    const c = a.clsOf(it.rootEnv.cells.get(x.id._b).value);
    a.standIns.set(x.id.name, c);
    a.loosen(c);
  }
  a.settleAll();
  // versions are chosen once, by what was found so far
  if (oneVersion(a, modes)) {
    a.unite(modes.keys());
    const sweep = () => { a.settleAll(); a.sweep(); if (a.work.length) a.settleAll(); };
    sweep();
    while (a.alike()) sweep();
  }
  for (;;) {
    const exposed = a.loosenings, found = checkInit(a);
    checkVars(a, found);
    const fresh = [ ...found ].filter(k => !absent.has(k));
    if (!fresh.length && a.loosenings === exposed) return a;
    for (const k of fresh) absent.add(k);
    a.addAbsent(new Set(fresh));
    a.settleAll();
  }
};
