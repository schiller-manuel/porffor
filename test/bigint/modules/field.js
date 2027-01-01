// constants, functions and variables that another module uses
export const BITS = 64n;
export const MASK = (1n << BITS) - 1n;
export const P = 2n ** 64n - 2n ** 32n + 1n;
export let state = 1n;
export let calls = 0;
export const setState = x => { state = x; };
export const next = () => {
  calls++;
  state = (state * 6364136223846793005n + 1442695040888963407n) & MASK;
  return state;
};
export const mul = (a, b) => a * b % P;
export const low = x => x & MASK;
export default class Field {
  static ZERO = 0n;
  static #one = 1n;
  static get ONE() { return Field.#one; }
  value;
  constructor(value) { this.value = (value % P + P) % P; }
  add(other) { return new Field(this.value + other.value); }
  times(other) { return new Field(mul(this.value, other.value)); }
  power(n) {
    let result = new Field(Field.ONE), base = this;
    for (; n > Field.ZERO; n >>= 1n) {
      if (n & 1n) result = result.times(base);
      base = base.times(base);
    }
    return result;
  }
  toString() { return `0x${this.value.toString(16).padStart(16, '0')}`; }
}
