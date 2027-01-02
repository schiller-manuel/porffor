// functions and objects that a loop calls and doesn't change: what kind they are and where the functions
// have their variables is read once, before the loop. Clang can write the loop once for each of them
// then, with their variables in registers.
import { NIL, isTyped } from '../analyze/value.js';
import { origin } from './fallback.js';

export default B => {
  B.findCallees = function () {
    const { c } = this;
    if (this.entries || !this.loops.size || c.fn.async || c.fn.generator) return;
    const loops = [ ...this.loops ].sort((x, y) => y[1].size - x[1].size), all = [];
    for (const b of c.ssa.blocks) if (this.v.reach[b.id] && this.depths[b.id]) for (const i of b.ins) {
      if (i.op !== 'call' && i.op !== 'callm') continue;
      const f = origin(i.a[0]), av = this.av(f);
      if (av.o.length < 2 || av.f & ~NIL || !av.o.every(isTyped) || !this.used.has(f)) continue;
      const [ header, set ] = loops.find(([ , set ]) => set.has(b) && !set.has(f.b)) ?? [];
      if (!header) continue;
      let x = all.find(x => x.f === f && x.header === header);
      if (!x) all.push(x = { f, header, set, calls: false, kind: '', env: '' });
      if (i.op === 'call' || i.x.key === 'call') x.calls = true;
      this.callees.set(i, x);
    }
  };
  // on the way into a loop
  B.readCallees = function (from, to) {
    let s = '';
    for (const x of new Set(this.callees.values())) if (x.header === to && !x.set.has(from)) {
      const { av, code } = this.val(x.f), read = (name, what) => { s += `${this.variableOf('u32', name += x.f.id)} = ${av.f ? `${code} > 1 ? ${what} : 0` : what}; `; return name; };
      x.kind = read('is', `CID(${code})`);
      if (x.calls) x.env = read('of', `M(Env, ${code}, 4)`);
    }
    return s;
  };
  // what was read of the one in code
  B.calleeOf = function (code) {
    const x = this.at && this.callees.get(this.at);
    return x && this.val(this.at.a[0]).code === code ? x : null;
  };
};
