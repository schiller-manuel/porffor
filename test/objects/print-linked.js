// objects that all link to each other: following every path to print them would never end
class Node { #id; constructor(n) { this.n = n; this.#id = n; this.to = []; } get id() { return this.#id; } }
const nodes = [];
for (let k = 0; k < 40; k++) nodes.push(new Node(k));
for (const a of nodes) for (const b of nodes) if (a !== b) a.to.push(b);
console.log(nodes[0]);
console.log(...nodes.slice(0, 2));
if (nodes[39].to[7].to[3].id !== 3) throw new Error('changed by printing');
