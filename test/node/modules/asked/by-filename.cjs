const { createRequire } = require('module'), ask = createRequire(__filename), again = require;
exports.names = [ ask('./one.cjs').name, createRequire(__dirname + '/')('./two.cjs').name, again('./one.cjs').name, module.require('./two.cjs').name ].join();
exports.same = ask('./one.cjs') === require('./one.cjs');
