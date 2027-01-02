
// instanceof asks proxies for their prototype, also when nothing else here needs Object.prototype
let asked = 0;
class Unmade { constructor(v) { this.v = v; } }
const p = new Proxy({}, { getPrototypeOf() { asked++; return null; } });
if (p instanceof Unmade || asked !== 1) throw new Error('asked ' + asked);
console.log('fine');
