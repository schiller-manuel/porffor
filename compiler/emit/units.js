// String.fromCharCode with a list: one text for all of its units, of bytes as long as each of them fits into one
import { ANY, ARGS, ELEMENTS, buffers, holdsBigs, isBot, join } from '../analyze/value.js';
import { C } from './c.js';

// one after the other, into a text that is as long as it will be
const EACH = `
static NOINLINE u64 units_wider(u64 s, u32 k, u32 c) {
  if (!SWIDE(s)) {
    const u64 to = STR_B(str_new(SLEN(s), 1), 1);
    for (u32 i = 0; i < k; i++) ((u16*)SCHARS(to))[i] = SCHARS(s)[i];
    s = to;
  }
  ((u16*)SCHARS(s))[k] = (u16)c;
  return s;
}
static inline __attribute__((always_inline)) u64 units_put(u64 s, u32 k, u32 c) {
  if (UNLIKELY(c > 255 || SWIDE(s))) return units_wider(s, k, c);
  ((u8*)SCHARS(s))[k] = (u8)c;
  return s;
}`;

export default (B, E) => {
  // what the function f makes of the typed array it is called with. null: f is another one, or the array has to be asked for its elements
  B.unitsOf = function (f, list, spread) {
    const [ type, more ] = list.av.f ? [] : buffers(list.av) ?? [];
    if (!type || more || holdsBigs(type) || list.lead?.length || f.av.f || f.av.o.length !== 1 || f.av.o[0].native !== 'String.fromCharCode') return null;
    if (spread) {
      const k = this.kindsOf(list.av, null);
      if (k.own.length !== 1 || k.typed || k.array || k.str || k.record || k.bad) return null;
    } else if (!this.getsOwn(list.av, 'length')) return null;
    const x = this.temp('u64', this.em.conv(list, 'box')), p = this.temp('u32', `(u32)${x}`), { c } = ELEMENTS[type];
    const n = `(u32)(UNLIKELY(BUFLEN(${p}) < 0 || PORF_VIEW_GONE(${p})) ? ${this.em[spread ? 'viewLength' : 'viewCount']()}(${x}) : BUFLEN(${p}))`;
    return c === 'u8' ? `${this.em.unitsOfBytes()}(BUFELS(${p}), ${n})` : `${this.em.unitsIn('El_' + c, this.int32(this.loaded(type, 'e[k].v')))}(BUFELS(${p}), ${n})`;
  };
  // the same for a list, which stays as it is meanwhile. number: makes a number of one of its values
  B.unitsListed = function (list, number) {
    const own = list.av.f === ARGS, a = own ? null : this.em.conv(list, 'ref'), { lead } = list;
    const c = own || list.plain ? null : this.arrays(list.av), of = c && this.layout.group(c[0].elem), rep = c ? this.layout.repOf(of) : 'box';
    if (c && !lead.length && /^(i32|b|i64|ti|f64)$/.test(rep)) {
      const av = c.reduce((r, x) => join(r, x.elem.av), c[0].elem.av);
      if (isBot(av)) return 'EMPTY_B';
      const at = this.temp('u32', `ELS(${a})`), n = this.temp('u32', `LEN(${a})`), made = unit => `${this.em.unitsIn('Any_' + this.layout.ctypeOf(of), unit)}(${at} + 8, ${n})`, all = made(this.int32({ av, rep, code: 'e[k].v' }));
      return rep === 'ti' ? `(arr_ints(${at}, ${n}) ? ${made('(int)e[k].v')} : ${all})` : all;
    }
    this.em.needs(EACH);
    const n = this.temp('u32', `${lead.length ? lead.length + ' + ' : ''}${own ? this.argCount() : c ? `LEN(${a})` : `PORF_ARR_LEN((u32)${list.code})`}`);
    const s = this.temp('u64', `${n} ? STR_B(str_new(${n}, 0), 0) : EMPTY_B`), k = this.temp('u32', '0');
    this.eachListed(list, 0, v => this.line(`${s} = units_put(${s}, ${k}++, (u16)${this.int32(number(v))});`), lead);
    return s;
  };
  // of n that stand together from at on. unit: e[k].v as one
  E.unitsIn = function (kept, unit) {
    return this.helper(`#units ${kept} ${unit}`, [ { name: '#at', type: C.u32 }, { name: '#n', type: C.u32 } ], C.u64, b => {
      b.line('if (!tn) return EMPTY_B;');
      b.line(`const struct ${kept}* const e = (const struct ${kept}*)P(tat, 0);`);
      b.line('u8 *o;');
      b.line('u32 p = str_some(tn, 0, &o), all = 0;');
      b.line(`for (u32 k = 0; k < tn; k++) { const u32 c = (u16)${unit}; o[k] = (u8)c; all |= c; }`);
      b.line('const int wide = all > 255;');
      b.line('if (UNLIKELY(wide)) {');
      b.line('if (p) porf_gc_free_last(p, 4 + tn);');
      b.line('p = str_some(tn, 1, &o);');
      b.line(`for (u32 k = 0; k < tn; k++) ((u16*)o)[k] = (u16)${unit};`);
      b.line('}');
      b.line('if (UNLIKELY(!p)) p = str_kept(tn, wide);');
      b.line('return STR_B(p, wide);');
    });
  };
  E.unitsOfBytes = function () {
    return this.helper('#units bytes', [ { name: '#at', type: C.u32 }, { name: '#n', type: C.u32 } ], C.u64, b => {
      b.line('if (!tn) return EMPTY_B;');
      b.line('u8 *o;');
      b.line('u32 p = str_some(tn, 0, &o);');
      b.line('put_chars(o, (const u8*)P(tat, 0), tn);');
      b.line('if (UNLIKELY(!p)) p = str_kept(tn, 0);');
      b.line('return STR_B(p, 0);');
    });
  };
  // 0 when its buffer is gone
  E.viewCount = function () {
    return this.helper('#view_count', [ { name: '#v', type: C.u64 } ], C.i32, b => {
      const n = b.temp('i32', this.conv(b.builtin('__Porffor_typedArray_lengthOrOOB', [ { av: ANY, rep: 'box', code: 'tv' } ]), 'i32'));
      b.line(`return ${n} < 0 ? 0 : ${n};`);
    });
  };
};
