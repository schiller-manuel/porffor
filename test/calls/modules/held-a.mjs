import startB, { isOdd } from './held-b.mjs';
export const inc = x => x + 1;
export let twice = (f, x) => f(f(x));
export var old = function (a, b) { return a + b; };
export const pair = [ x => x + 1, x => x + 2 ];
export const callPair = x => pair.map(f => f(x));
let n = 0;
export const count = () => ++n;
export const Point = function (x, y) { this.x = x; this.y = y; };
Point.prototype.sum = function () { return this.x + this.y; };
const mine = () => 'a';
export const name = () => mine();
export const isEven = n => n === 0 ? true : isOdd(n - 1);
export function declared() { return 1; }
export const early = [ startB(), isOdd(3) ];
