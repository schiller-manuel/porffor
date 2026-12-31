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
// null when unknown code has to be taken to get both
export const proxied = (a, [ target = UNDEF, handler = UNDEF ]) => {
  if (!handles(a, handler)) return null;
  const result = V.OBJECT;
  if (a.frozen) return result;
  if (handler.f || target.f & ~O) a.throws('TypeError');
  const was = a.rejecting;
  // whoever uses the proxy gets what they throw
  if (!a.trapped) { a.trapped = new Slot('thrown by traps'); a.trapped.loose = a.trapped.leaked = a.trapped.keep = true; }
  a.rejecting = a.trapped;
  let open = false;
  if (a.secrets !== null) a.secrets.proxies.add(a.now);
  for (const h of handler.o) {
    a.expose(h);
    for (const name in TRAPS) {
      const f = a.lookup(h, name), own = V.withFlags(f, ~NIL);
      if (f.f & NIL && !SPARE.has(name)) open = true;
      if (V.isBot(own)) continue;
      const r = a.callBack(own, objOf(h, h.single), [ target, ...TRAPS[name] ]);
      a.escape(r);
      if (name !== 'get') continue;
      a.renamed(V.STRING, r);
      if (r.f & O || r.o.some(x => x.kind === 'func' || x.kind === 'native' || x.kind === 'host')) a.answersAll();
      if (a.secrets !== null) for (const { sym, given } of a.secrets.wanted()) a.write(given, a.callBack(own, objOf(h, h.single), [ target, V.constAV(sym), ANY ]));
    }
  }
  a.rejecting = was;
  for (const x of target.o) {
    if (open || a.targetsShown || !known(x) || x.kind !== 'object' && x.kind !== 'array') { a.escape(objOf(x, x.single)); continue; }
    a.asking(x);
    a.targets.add(x);
  }
  return result;
};
