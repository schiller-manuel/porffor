// new Proxy(target, handler). The runtime calls the traps itself and gives them the target as it is,
// so one with a layout keeps it when a trap answers for everything it has
import { Slot, known } from './index.js';
import * as V from './value.js';
const { ANY, UNDEF, NIL, O, join, objOf } = V;

const KEY = join(V.STRING, V.SYMBOL);
// what they are called with after the target
const TRAPS = {
  get: [ KEY, ANY ], set: [ KEY, ANY, ANY ], has: [ KEY ], deleteProperty: [ KEY ], defineProperty: [ KEY, ANY ], getOwnPropertyDescriptor: [ KEY ],
  ownKeys: [], getPrototypeOf: [], setPrototypeOf: [ ANY ], isExtensible: [], preventExtensions: [], apply: [ ANY, ANY ], construct: [ ANY, ANY ]
};
// without one of these the target is still only asked by its traps
const SPARE = new Set([ 'isExtensible', 'preventExtensions', 'apply', 'construct' ]);

// names an object only gets later
export const later = x => x.kind === 'object' ? [ ...x.fields.values() ].filter(f => f.exists && f.absent && !V.isPrivate(f.name)) : [];
const ADDS = new Set([ 'object', 'setprop', 'defprop' ]);
// Without a trap Object.freeze reaches the target, then what it has limits what traps can say. Something else has its names in this case
// (E.typedKeys). Which of the later ones are there it has to keep itself, nothing adds one afterwards (Layout.marks)
export const settled = (a, x) => (x.kind === 'array' ? !x.grows && !x.resized : x.kind === 'object' && (!x.extra || V.isBot(x.extra.av)) &&
  (l => !l.length || l.length < 32 && !x.deleted && l.every(f => !f.accessor && [ ...f.writers ?? [] ].every(n => ADDS.has(n.i.op))))(later(x))) &&
  !x.closed && ![ ...x.fields.values() ].some(f => f.fixed) && !x.protoSlot && !x.moved && x.proto?.single === a.realm[x.kind === 'array' ? 'ArrayPrototype' : 'ObjectPrototype'];

// whether it is known what a handler has
export const handles = (a, { f, o }) => {
  for (const x of o) a.asking(x);
  return !(f & O) && o.length > 0 && o.every(x => x.kind === 'object' && known(x));
};
// where the arguments of a call start among its operands, 0 when they are others
export const startOf = (c, { op, a }, args) => {
  const n = op === 'call' ? 2 : op === 'callm' || op === 'new' ? 1 : 0;
  return n && a.length === n + args.length && args.every((v, k) => v === c.vals[a[n + k].id]) ? n : 0;
};
// Which target can have which handler. Where ways meet, both came along the same one:
// let target = x, handler = one; if (…) { target = [ x ]; handler = another; }
const MOST = 16;
const together = (c, x, y, l = [], seen = []) => {
  if (l.length > MOST || seen.some(s => s.c === c && s.x === x && s.y === y)) return l;
  const met = x.op === 'phi' && y.op === 'phi' && x.b === y.b, given = x.op === 'param' && y.op === 'param' && c.cls?.direct;
  if (met || given) seen.push({ c, x, y });
  if (met) x.a.forEach((v, n) => { if (c.edges[x.b.first + n]) together(c, v, y.a[n], l, seen); });
  else if (given) {
    for (const { c: by, i } of c.callers) if (!by.dropped) { const n = i.op === 'call' ? 2 : 1; together(by, i.a[n + +x.x], i.a[n + +y.x], l, seen); }
  } else {
    const t = c.vals[x.id], h = c.vals[y.id];
    if (!V.isBot(t) && !V.isBot(h) && !l.some(p => p[0] === t && p[1] === h)) l.push([ t, h ]);
  }
  return l;
};
const pairsOf = ({ c, i }) => {
  const [ , x, y ] = i.a, l = together(c, x, y);
  return l.length > MOST ? [ [ c.vals[x.id], c.vals[y.id] ] ] : l;
};
// one of them can get more without all together getting any
export const checkPairs = a => {
  for (const [ n, l ] of a.pairs) if (!n.c.dropped) {
    const now = pairsOf(n);
    if (now.length !== l.length || now.some(([ t, h ], k) => t !== l[k][0] || h !== l[k][1])) { a.pairs.delete(n); a.push(n); }
  }
};
// null when unknown code has to be taken to get both
export const proxied = (a, args) => {
  const [ target = UNDEF, handler = UNDEF ] = args, { c, i } = a.now;
  if (!handles(a, handler)) return null;
  const result = V.OBJECT;
  if (a.frozen) return result;
  if (handler.f || target.f & ~O) a.throws('TypeError');
  const was = a.rejecting, own = i.op === 'new' && startOf(c, i, args) > 0, l = own ? pairsOf(a.now) : [ [ target, handler ] ], open = new Set();
  if (own) a.pairs.set(a.now, l);
  // whoever uses the proxy gets what they throw
  if (!a.trapped) { a.trapped = new Slot('thrown by traps'); a.trapped.loose = a.trapped.leaked = a.trapped.keep = true; }
  a.rejecting = a.trapped;
  if (a.secrets !== null) a.secrets.proxies.add(a.now);
  for (const h of handler.o) {
    a.expose(h);
    for (const name in TRAPS) if (!SPARE.has(name) && a.lookup(h, name).f & NIL) for (const [ t, { o } ] of l) if (o.includes(h)) for (const x of t.o) open.add(x);
  }
  for (const [ t, { o } ] of l) for (const h of o) for (const name in TRAPS) {
    const f = V.withFlags(a.lookup(h, name), ~NIL);
    if (V.isBot(f)) continue;
    const r = a.callBack(f, objOf(h, h.single), [ t, ...TRAPS[name] ]);
    a.escape(r);
    if (name !== 'get') continue;
    a.renamed(V.STRING, r);
    if (r.f & O || r.o.some(x => x.kind === 'func' || x.kind === 'native' || x.kind === 'host')) a.answersAll();
    if (a.secrets !== null) for (const { sym, given } of a.secrets.wanted()) a.write(given, a.callBack(f, objOf(h, h.single), [ t, V.constAV(sym), ANY ]));
  }
  a.rejecting = was;
  for (const x of target.o) {
    if (open.has(x) || a.targetsShown || !known(x) || x.kind !== 'object' && x.kind !== 'array') { a.escape(objOf(x, x.single)); continue; }
    a.asking(x);
    a.targets.add(x);
  }
  return result;
};
