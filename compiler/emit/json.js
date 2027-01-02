// JSON.stringify of objects with a layout: a C function for each, which knows the names and where the values are
import { U, N, S, O, BIG, SYM, ANY, STRING, UNDEF, constOf, int, isBot, isTyped, join, withFlags } from '../analyze/value.js';
import { silent } from '../analyze/natives.js';
import { fromList, EACH, CTYPE } from './layout.js';
import { C } from './c.js';
import { SPARE, CALLED, RETURNED, JSON_CALLS } from '../json.js';

// a number as the typed code keeps it
const TI = `
static inline u8 *json_ti(u8 *p, u64 x) { return ISI(x) ? json_int(p, (int)x) : json_num(p, TD(x)); }
`;

const bytesOf = text => {
  const out = [];
  let more = 0;
  for (const part of text.match(/[\0-\xff]+|[^\0-\xff]+/g) ?? []) {
    const n = part.length, wide = part.charCodeAt(0) > 255;
    if (wide) { out.push(2, n & 255, n >> 8 & 255, n >> 16 & 255, n >>> 24); more += 5 + n; }
    for (let i = 0; i < n; i++) { const c = part.charCodeAt(i); out.push(c & 255); if (wide) out.push(c >> 8); }
  }
  return { out, more };
};
const quoted = l => l.map(c => c >= 32 && c < 127 && !'"\\?(){};\'/'.includes(String.fromCharCode(c)) ? String.fromCharCode(c) : '\\' + c.toString(8).padStart(3, '0')).join('');
const absent = (rep, x) => rep === 'ref' ? `${x} == UNDEF` : rep === 'box' ? `${x} == JV_UNDEFINED_BITS` : `${rep === 'f64' ? `BD(${x})` : x} == UNDEF_N`;
const LINE = '\n'; // a new line is never text, all of those are escaped

// the text of a value or of what is in one. constant text is kept back to be put together
class Writer {
  constructor(b, pretty) { Object.assign(this, { b, pretty, room: CALLED, text: '' }); }

  check() { this.b.line('if (UNLIKELY(p >= json_end)) p = json_grow(p, 0);'); this.room = 0; }
  need(n) { if (this.room + n > SPARE) this.check(); this.room += n; }
  line(s) { this.flush(); this.b.line(s); }
  flush() {
    const { text, b } = this;
    if (!text) return;
    this.text = '';
    for (const part of text.split(/(\n)/)) {
      if (part === LINE) { b.line('p = json_line(p, tlevel + 1);'); this.room = 64; }
      if (part === LINE || !part) continue;
      const { out, more } = bytesOf(part), n = out.length;
      if (more) b.line(`json.more += ${more};`);
      if (n > 128) { b.line(`p = json_put(p, "${quoted(out)}", ${n});`); this.room = 0; continue; }
      const r = n > 8 ? n + 15 & ~15 : n > 4 ? 8 : n > 2 ? 4 : n;
      this.need(r);
      b.line(n === 1 ? `*p++ = ${out[0]};` : `memcpy(p, "${quoted(out)}${'\\000'.repeat(Math.max(r - n - 1, 0))}", ${r}); p += ${n};`);
    }
  }
  choose(test, yes, no) {
    this.line(`if (${test}) {`);
    const { room } = this;
    yes();
    this.flush();
    const after = this.room;
    this.room = room;
    if (no) { this.b.line('} else {'); no(); this.flush(); }
    this.b.line('}');
    this.room = Math.max(this.room, after);
  }
  // code gives 0 when it has no text
  call(code, sure, before, after, other) {
    const { b } = this;
    let back = '';
    if (!sure) {
      this.flush();
      back = `p = json_buf + ${b.temp('const u64', 'p - json_buf')};`;
      if (this.pretty || bytesOf(before).more) back += ` json.more = ${b.temp('const u64', 'json.more')};`;
    }
    this.text += before;
    this.flush();
    if (this.room > CALLED) this.check();
    if (sure) b.line(`p = (u8*)${code};`);
    this.room = RETURNED;
    if (sure) { this.text = after; return; }
    const q = b.temp('u8 *const', `(u8*)${code}`);
    this.choose(q, () => { b.line(`p = ${q};`); this.text = after; }, () => { b.line(back); this.text = other; });
  }

  // other: written instead when it has no text
  value(v, before, after, other, key) {
    const { b } = this, { av, rep } = v, known = b.em.jsonText(av);
    if (known !== null && (known === undefined || constOf(av) || !this.pretty && known.length <= 128)) { this.text += known === undefined ? other : before + known + after; return; }
    this.flush();
    v = { ...v, code: b.temp(CTYPE[rep], v.code) };
    if (av.f & U) return this.choose(absent(rep, v.code), () => { this.text = other; }, () => this.present({ ...v, av: withFlags(av, ~U) }, before, after, other, key));
    this.present(v, before, after, other, key);
  }
  present(v, before, after, other, key) {
    const { b } = this, { em } = b, { av, rep, code } = v, typed = av.o.filter(isTyped), rest = withFlags(av, -1, av.o.filter(x => !isTyped(x)));
    const objects = () => this.call(`${em.jsonSet(typed, this.pretty)}((u64)p, (u32)${code}${this.pretty ? ', tlevel + 1' : ''})`, !typed.some(c => em.silent(c)), before, after, other);
    const text = f => {
      if (f & (O | BIG | SYM) || rest.o.length) return this.call(`${em.jsonAny()}(p, ${em.conv({ ...v, av: rest }, 'box')}, ${key}, ${this.pretty ? 'tlevel + 1' : '0'})`, false, before, after, other);
      this.text += before + (f === N ? 'null' : f === S ? '"' : '');
      if (f !== N) {
        this.flush();
        const [ n, call ] = f === S ? [ 16, `json_str(p, ${code})` ] : rep === 'b' ? [ 8, `json_bool(p, ${code})` ] : rep === 'i32' || rep === 'ti' ? [ rep === 'ti' ? 26 : 11, `json_${rep === 'ti' ? 'ti' : 'int'}(p, ${code})` ] : [ 26, rep === 'box' ? `json_box(p, ${code})` : `json_num(p, ${em.conv(v, 'f64')})` ];
        this.need(n);
        b.line(`p = ${call};`);
      }
      this.text += (f === S ? '"' : '') + after;
    };
    if (!typed.length) return rest.f === (S | N) && !rest.o.length ? this.choose(`${code} == NULL_B`, () => text(N), () => text(S)) : text(rest.f);
    if (isBot(rest)) return objects();
    this.choose(rep === 'ref' ? `${code} > 1` : `ISTYPED(${code})`, objects, () => text(rest.f));
  }

  object(c) {
    const { b } = this, { em } = b, { a } = em, line = this.pretty ? LINE : '', colon = this.pretty ? ': ' : ':';
    const list = [];
    for (const name of a.keysOf(c, [], true)) {
      const { v } = b.source(c, name, '(u32)to'), known = em.jsonText(v.av);
      if (known !== undefined) list.push({ name, v, sure: known !== null || !(v.av.f & (U | O | BIG | SYM)) && !v.av.o.some(x => em.silent(x) || !isTyped(x)) });
    }
    // no comma needs a test when one is always there
    const first = list.findIndex(x => x.sure);
    this.text += '{';
    list.forEach(({ name, v }, k) => {
      const comma = first !== -1 && k > first;
      this.value(v, (comma ? ',' : '') + line + JSON.stringify(name) + colon, comma || k === first ? '' : ',', '', em.str(name));
    });
    if (!list.length) this.text += '}';
      else if (first === -1) this.choose('p[-1] == \',\'', () => { this.b.line('p--;'); this.close('}'); }, () => { this.text = '}'; });
      else this.close('}');
  }
  close(end) {
    if (this.pretty) { this.line('p = json_line(p, tlevel);'); this.room = 64; }
    this.text += end;
  }

  array(c) {
    const { b } = this, { layout } = b, g = layout.group(c.elem), rep = layout.repOf(g), size = EACH[rep], { av } = c.elem;
    if (isBot(av)) { this.text += '[]'; return; }
    const n = b.temp('const u32', 'LEN(to)');
    // nothing else runs in between
    const simple = !av.o.length && !(av.f & (O | BIG | SYM)), els = simple ? b.temp('const u32', 'ELS(to)') : 'ELS(to)';
    this.text += '[';
    this.flush();
    if (this.room > CALLED) this.check();
    b.line(`for (u32 i = 0; i < ${n}; i++) {`);
    this.room = CALLED;
    const line = this.pretty ? LINE : '', one = () => this.value(fromList(av, rep, `M(G${g.id}, ${els}, 8 + i * ${size})`), line, ',', line + 'null,', 'BD((double)i)');
    if (simple) one(); else this.choose('i < LEN(to)', one, () => { this.text = line + 'null,'; });
    this.flush();
    if (this.room > CALLED) this.check();
    b.line('}');
    this.room = CALLED;
    if (this.pretty) this.choose(n, () => { b.line('p--;'); this.close(''); }); else b.line(`p -= ${n} != 0;`);
    this.text += ']';
  }
}

export default (Body, Emitter) => {
  const E = Emitter.prototype;
  const ON = [ { name: '#p', type: C.u64 }, { name: '#o', type: C.u64 } ], AT = [ ...ON, { name: '#level', type: C.u32 } ];

  E.silent = function (c) { return silent(this.a, c); };
  // the text when it is always the same, undefined when there is none, null when it depends
  E.jsonText = function (av) {
    const k = constOf(av), [ c ] = av.o, all = this.jsonTexts ??= new Map();
    if (k) return typeof k.v === 'bigint' ? null : JSON.stringify(k.v);
    if (!(av.f & ~(U | SYM)) && av.o.every(c => this.silent(c))) return undefined;
    if (av.f || av.o.length > 1 || !isTyped(c) || c.kind === 'array') return null;
    if (c.kind === 'regexp') return '{}';
    if (all.has(c)) return all.get(c);
    all.set(c, null);
    const out = [];
    for (const name of this.a.keysOf(c, [], true)) {
      const text = this.jsonText(this.a.lookup(c, name));
      if (text === null) return null;
      if (text !== undefined) out.push(JSON.stringify(name) + ':' + text);
    }
    all.set(c, `{${out.join(',')}}`);
    return all.get(c);
  };

  // u8 *(u8 *p, object), pretty ones with their level. 0 for functions
  E.jsonMade = function (pretty) { return this.link.newFunc({ name: '#json', params: pretty ? AT : ON, retType: C.u64 }); };
  E.jsonBody = function (pretty, b, f, before = '', after = '') {
    b.end('');
    const text = [ before, ...b.f.body.map(x => x.text.trim()), after ].filter(Boolean).join('\n'), key = +pretty + text, same = this.jsonSame ??= new Map();
    if (!f && same.has(key)) return same.get(key);
    f ??= this.jsonMade(pretty);
    f.body = [ { text } ];
    same.set(key, f);
    return f;
  };
  E.jsonSet = function (classes, pretty) {
    const of = new Map(classes.map(c => [ c, this.silent(c) ? null : this.jsonOf(c, pretty) ])), call = f => `\x01F${f.index}\x01`;
    if (new Set(of.values()).size === 1 && of.get(classes[0])) return call(of.get(classes[0]));
    const b = this.scratch({});
    b.dispatch([ ...classes ].sort((x, y) => x.cid - y.cid), '(u32)to', c => ({ text: String(of.get(c)?.index), v: of.get(c) }), f => b.line(f ? `return ${call(f)}(tp, to${pretty ? ', tlevel' : ''});` : 'return 0;'));
    return call(this.jsonBody(pretty, b));
  };
  E.jsonOf = function (c, pretty) {
    const all = (this.jsons ??= [ new Map(), new Map() ])[+pretty];
    let w = all.get(c);
    if (w) { if (!w.done) { w.within = true; w.f ??= this.jsonMade(pretty); } return w.f; }
    all.set(c, w = { f: null, done: false, within: false });
    const b = this.scratch({}), t = new Writer(b, pretty);
    if (c.kind === 'array') t.array(c); else if (c.kind === 'regexp') t.text = '{}'; else t.object(c);
    t.flush();
    if (t.room > RETURNED) t.check();
    w.done = true;
    // every circle comes back to one of these
    const enter = w.within ? 'volatile u32 keep = (u32)to;\njson_open((u32)to);' : '';
    return w.f = this.jsonBody(pretty, b, w.f, `u8 *p = (u8*)tp;\n${enter}`.trim(), `${w.within ? 'json.depth--;\n' : ''}return (u64)p;`);
  };

  // something without a layout inside
  E.jsonAny = function () {
    for (const x of JSON_CALLS) this.link.include(x);
    return 'json_inside';
  };

  Body.prototype.json = function (i, name, thisv, args) {
    const [ v, , space ] = args, { em } = this;
    if (!v?.av.o.some(isTyped)) return null;
    const k = space ? constOf(space.av) : { v: undefined };
    const plain = !!k && !(typeof k.v === 'number' ? k.v >= 1 : k.v?.length), text = plain ? em.jsonText(v.av) : null;
    if (text !== null) return em.constV(text);
    if (!em.extra.some(x => x.json)) { em.link.include(JSON_CALLS[0]); em.extra.push({ json: true, text: TI }); }
    const r = this.temp('u64', 'JV_UNDEFINED_BITS');
    this.split(v, o => {
      const list = o.av.o, sets = [ plain || !k ? em.jsonSet(list, false) : null, plain ? null : em.jsonSet(list, true) ];
      const f = em.helper(`#json_text ${sets.join(' ')}`, plain ? [ ON[1] ] : [ ON[1], { name: '#space', type: C.u64 } ], C.u64, b => {
        b.line('const u64 at = json_start(); u8 *p = json_buf + at;');
        if (!plain) b.line('volatile u64 keep = tspace; (void)keep; json_gap(tspace);');
        const [ x, y ] = [ `${sets[0]}((u64)p, to)`, `${sets[1]}((u64)p, to, 0)` ];
        b.line(`p = (u8*)${plain ? x : k ? y : `(json.gap_n ? ${y} : ${x})`};`);
        if (list.some(c => em.silent(c))) b.line('if (!p) return JV_UNDEFINED_BITS;');
        b.line('return json_finish(p, at);');
      });
      this.line(`${r} = ${f}(${o.code}${plain ? '' : `, ${em.conv(space, 'box')}`});`);
    }, x => {
      if (x.av.f & ~U || x.av.o.length) this.genericNative(i, name, thisv, [ x, ...args.slice(1) ], false, y => this.line(`${r} = ${em.conv(y, 'box')};`));
    });
    return { av: join(STRING, UNDEF), rep: 'box', code: r };
  };
};
