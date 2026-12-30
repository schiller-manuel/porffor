globalThis.ran.push('throws.cjs');
exports.name = 'throws';
if (globalThis.ran.filter(x => x === 'throws.cjs').length < 2) throw new Error('no such luck');
