module.exports = typeof global === 'object' && global || Function('return this')();
