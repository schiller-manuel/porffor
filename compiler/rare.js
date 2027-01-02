// Functions whose calls are all on ways that hardly ever run.
//
// What a function still needs after a call is in registers each function saves for its caller. It does so whenever it runs,
// also when it gets to none of its calls, and that chains each round of a loop that calls it to the one before. So where all it
// calls is marked PORF_SELDOM it calls copies that keep all registers: rare_<name>. Helpers and macros that stand in place
// of their call are copied too, when they get to such a call. Keeping them costs more than a call does: PORF_OFTEN(call) is for
// the places that do get to it, as where a new list gets its elements.

const NONE = 0, SELDOM = 1, OFTEN = 2;

// one of a file's definitions, which start at the beginning of a line, or a condition they are under
const HEAD = /^#\s*(if|ifdef|ifndef|elif|else|endif)\b((?:[^\\\n]|\\[^])*)|^#define (\w+)(\([^)\n]*\))?|^((?:[A-Za-z_][\w*]*(?:\((?:[^()]|\((?:[^()]|\([^()]*\))*\))*\))?[ *]+)+)(\w+)\(([^;{}]*)\) ?(?=\{)/gm;
const CALL = /\]\s*\(|\(\*\w+\)\s*\(|([A-Za-z_]\w*)\s*(?=\()/g;
// what makes no call where its size is known
const MEMORY = /^mem(?:cpy|set|move|cmp)$/;
const QUIET = new RegExp(`^(?:if|for|while|switch|return|do|else|case|goto|default|sizeof|defined|typeof|__typeof__|_Generic|_Alignas|_Static_assert|__attribute__|__asm__|asm|__extension__|volatile|const|\
[uif]\\d+|jsval|jsbits|double|float|int|unsigned|char|void|long|u?int\\d+_t|size_t|fabsf?|fmin|fmax|floorf?|sqrtf?|ceilf?|truncf?|rintf?|copysign|isnan|isinf|isfinite|signbit|__builtin_\\w+|_mm_\\w+)$`);
const ATTRIBUTES = /\b(?:static|extern|inline|PORF_\w+|NOINLINE|COLD|__attribute__\s*\(\((?:[^()]|\((?:[^()]|\([^()]*\))*\))*\)\))\s*/g;

// where the bracket at i closes
const closes = (text, i) => {
  const open = text[i], close = open === '(' ? ')' : '}';
  for (let depth = 0; i < text.length; i++) {
    const c = text[i];
    if (c === '"' || c === "'") { for (i++; i < text.length && text[i] !== c; i++) if (text[i] === '\\') i++; }
      else if (c === '/' && text[i + 1] === '/') i = text.indexOf('\n', i);
      else if (c === '/' && text[i + 1] === '*') i = text.indexOf('*/', i);
      else if (c === open) depth++;
      else if (c === close && --depth === 0) return i;
    if (i === -1) break;
  }
  return text.length;
};
const sized = (text, i) => /,\s*(?:\d+u?|sizeof\b[^,]*)\)$/.test(text.slice(i, closes(text, i) + 1));

const read = (text, into) => {
  const under = [];
  for (const m of text.matchAll(HEAD)) {
    if (m[1]) {
      const what = m[2].replace(/\/\/.*/, '').trim(), now = m[1] === 'ifdef' ? `defined(${what})` : m[1] === 'ifndef' ? `!defined(${what})` : what;
      if (m[1].startsWith('if')) under.push({ not: [], now });
        else if (m[1] === 'endif') under.pop();
        else if (under.length) { const x = under.at(-1); x.not.push(x.now); x.now = m[1] === 'elif' ? now : null; }
      continue;
    }
    const start = m.index + m[0].length, when = under.flatMap(x => [ ...x.not.map(y => `!(${y})`), ...x.now === null ? [] : [ `(${x.now})` ] ]).join(' && '), name = m[3] ?? m[6];
    let end = start;
    if (m[3]) do end = text.indexOf('\n', end + 1); while (text[end - 1] === '\\'); else end = closes(text, start) + 1;
    if (!into.has(name)) into.set(name, []);
    into.get(name).push({ when, macro: !!m[3], args: m[4] ?? '', head: m[5], params: m[7], body: text.slice(start, end).replace(/"(?:[^"\\]|\\.)*"|\/\/[^\n]*/g, x => x[0] === '"' ? x : '') });
  }
  return into;
};

// text: of the runtime, makers: definitions by name that are only written where they are called
export default (text, makers) => {
  const defs = read(text, new Map()), known = new Map();
  const defsOf = name => defs.get(name) ?? (makers.has(name) ? read(makers.get(name), defs).get(name) : undefined);

  const inPlace = d => d.macro || /\binline\b|\bPORF_ALWAYS_INLINE\b/.test(d.head);
  const wayOf = name => {
    if (QUIET.test(name)) return NONE;
    if (name === 'PORF_OFTEN') return OFTEN;
    let way = known.get(name);
    if (way !== undefined) return way;
    known.set(name, NONE); // while it is looked at
    const list = defsOf(name);
    way = !list ? OFTEN : defs.has('rare_' + name) ? SELDOM : Math.max(...list.map(d =>
      inPlace(d) ? waysIn(d.body) : /\b(?:PORF_NORETURN|noreturn|PORF_LEAF|PORF_RARE)\b/.test(d.head) ? NONE : /\b(?:PORF_SELDOM|PORF_COLD|COLD)\b/.test(d.head) ? SELDOM : OFTEN));
    known.set(name, way);
    return way;
  };
  // names: gets those that are called seldom
  const waysIn = (body, names = null) => {
    let way = NONE;
    const alias = /^\s*([A-Za-z_]\w*)\s*$/.exec(body);
    if (alias && defsOf(alias[1])) { way = wayOf(alias[1]); if (way === SELDOM) names?.add(alias[1]); return way; }
    for (const m of body.matchAll(CALL)) {
      const x = m[1] === undefined ? OFTEN : MEMORY.test(m[1]) ? (sized(body, m.index + m[0].length) ? NONE : OFTEN) : wayOf(m[1]);
      if (x === OFTEN) return OFTEN;
      if (x === SELDOM) { way = SELDOM; names?.add(m[1]); }
    }
    return way;
  };
  const renamed = (body, names) => body.replace(/\b[A-Za-z_]\w*\b/g, x => names.has(x) ? 'rare_' + x : x);

  return {
    // the names whose copies text has to call, null when there are none or it makes calls anyway
    of: (text) => {
      const names = new Set();
      return waysIn(text, names) === SELDOM ? names : null;
    },
    renamed,
    // their definitions but those in had, which gets them
    copies: (names, had) => {
      const out = [];
      const add = name => {
        if (had.has(name)) return;
        had.add(name);
        if (defs.has('rare_' + name)) return;
        for (const d of defsOf(name)) {
          let c;
          if (inPlace(d)) {
            const inner = new Set();
            waysIn(d.body, inner);
            for (const x of inner) add(x);
            // where it isn't worth copying into its caller it is a call after all
            c = (d.macro ? `#define rare_${name}${d.args}` : `${d.head}PORF_KEEPS rare_${name}(${d.params}) `) + renamed(d.body, inner);
          } else {
            const type = d.head.replace(ATTRIBUTES, '').trim(), args = d.params.trim() === 'void' ? '' : d.params.split(',').map(x => /(\w+)\s*$/.exec(x)[1]).join(', ');
            c = `static PORF_RARE ${type} rare_${name}(${d.params}) { ${type === 'void' ? '' : 'return '}${name}(${args}); }`;
          }
          out.push(d.when ? `#if ${d.when}\n${c}\n#endif\n` : c + '\n');
        }
      };
      for (const x of names) add(x);
      return out.join('');
    }
  };
};
