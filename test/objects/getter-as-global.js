// getters of Object.prototype read by their bare name, in a program without anything unknown in it
const four = Math.random() < 2 ? 4 : 0; // so that it isn't all done while compiling
const code = f => { try { f(); } catch (e) { return e.code ?? e.name; } return 'nothing'; };
Object.defineProperty(Object.prototype, 'refused', { configurable: true, get() { throw { code: four }; } });
const thrown = code(() => refused);
if (thrown !== 4) throw new Error(`what the getter throws: ${thrown}`);

let calls = 0;
Object.defineProperty(Object.prototype, 'given', { configurable: true, get() { calls++; return four; } });
const kind = () => typeof given;
const first = kind(), second = kind();
if (first !== 'number' || second !== 'number') throw new Error(`typeof: ${first}, ${second}`);
if (calls !== 2) throw new Error(`typeof twice: ${calls} calls`);
console.log('ok');
