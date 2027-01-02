// a.x - b.x when nothing is known about either: most often both are numbers, and one question tells before anything is
// converted. What follows is there for all other values and passed over then
import { BOOLEAN, NUM, NUMBER, NZ } from '../analyze/value.js';

const TESTS = new Set([ '<', '>', '<=', '>=' ]), COUNTS = new Set([ '+', '-', '*', '/', '%', '**', '&', '|', '^', '<<', '>>', '>>>' ]);

export default B => {
  const isNumber = av => !(av.f & ~(NUM | NZ)) && !av.o.length;
  // i is the nth of ins, which are written in this order
  B.bothNumbers = function (i, ins, n) {
    const converts = x => x.op === 'toprim' && x.x !== 'string' && x.uses.length === 1 && this.used.has(x) && !this.v.checks?.has(x) && !this.folded.has(x);
    if (!converts(i) || !this.odd(this.val(i.a[0]))) return;
    const to = i.uses[0], next = ins[n + 1], other = next === to ? null : next;
    if (to.op !== 'bin' || !TESTS.has(to.x) && !COUNTS.has(to.x) || !this.used.has(to) || this.isConst(to) || this.checked(to) || this.folded.has(to) || this.extended.has(to) || this.growing.has(to) || this.c.appends?.has(to) || this.passed?.has(to)) return;
    if (other && !(converts(other) && other.uses[0] === to && ins[n + 2] === to) || [ other, to ].some(x => this.cuts?.has(x))) return;
    const sides = to.a.map(x => this.val(x === i || x === other ? x.a[0] : x));
    if (!sides.every(v => v.av.f & NUM)) return;
    const end = `Ln${this.temps++}`, tests = [];
    this.line('{');
    const [ l, r ] = sides.map(v => {
      if (isNumber(v.av)) return this.f64(v);
      const t = this.temp('jsval', this.em.conv(v, 'jv'));
      tests.push(`JUD(${t})`);
      return `JUD(${t})`;
    });
    this.line(`if (LIKELY(${tests.length === 2 ? `porf_are_num(${tests.join(', ')})` : `porf_is_num(${tests[0]})`})) {`);
    this.assign(to, TESTS.has(to.x) ? { av: BOOLEAN, rep: 'b', code: `(${l} ${to.x} ${r})` } : { av: NUMBER, rep: 'f64', code: this.arithmetic(to.x, l, r) });
    this.line(`goto ${end};`);
    this.line('}');
    this.line('}');
    (this.passed ??= new Map()).set(to, end);
  };
};
