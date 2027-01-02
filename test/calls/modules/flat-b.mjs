export const Config = { name: 'b', count: 10, next() { return ++this.count; } };
const levels = { LOW: 'LOW', join: x => levels.LOW + ':' + x };
export const level = () => levels.join(Config.name);
const Hidden = { twice: x => x * 2 };
export default { name: 'default', twice: x => Hidden.twice(x) };
