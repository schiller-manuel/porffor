var Config = { name: 'c', count: 100 };
Config.next = function () { return ++Config.count; };
const Hidden = { deep: { n: 1 } };
exports.name = Config.name;
exports.next = () => Config.next();
module.exports.Config = Config;
exports.sub = { deep: Hidden.deep };
