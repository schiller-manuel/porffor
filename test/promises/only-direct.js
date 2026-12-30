// the only promises of a program come from an async function that never waits
let failed = 0;
const check = (name, got, want) => { if (got !== want) { failed++; console.log(`${name}: ${got} instead of ${want}`); } };

const never = async (a, b) => a - b;
const given = never(5, 3);
check('an object', typeof given, 'object');
check('its text', String(given), '[object Promise]');
check('another one each time', never(1, 1) === never(1, 1), false);

if (failed) throw new Error(`${failed} failed`);
console.log('ok');
