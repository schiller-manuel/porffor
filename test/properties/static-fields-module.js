// what static-fields.js shares with another module
export class Counter {
  static count = 0;
  static text = '';
  static last;
  static #hidden = 0;
  static add(n) { this.count += n; this.last = n; return this.count; }
  static hide(n) { Counter.#hidden += n; return Counter.#hidden; }
  static get twice() { return this.count * 2; }
  static set twice(v) { this.count = v / 2; }
}
export class Special extends Counter {}
export function plain() { plain.calls++; return plain.calls; }
plain.calls = 0;
export const read = o => o.count, write = (o, v) => { o.count = v; }, tally = {};
export const count = k => { tally[k] = (tally[k] ?? 0) + 1; };
