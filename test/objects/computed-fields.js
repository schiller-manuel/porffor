// class fields that aren't part of a group next to a group without any, needs only some of the runtime's helpers
const key = 'k';
class Computed { [key + 1] = 1; [key + 2] = 2; }
function Plain(x) { this.a = x; this.b = x + 1; }
for (let i = 0; i < 3; i++) {
  const o = new Computed(), p = new Plain(i);
  if (o.k1 !== 1 || o.k2 !== 2 || p.a !== i || p.b !== i + 1) throw new Error('fields: ' + JSON.stringify([ o, p ]));
}
