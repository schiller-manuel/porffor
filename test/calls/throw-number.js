// a variable that is a whole number as the thrown value
const f = to => {
  const whole = to | 0;
  if (to > 2) throw whole;
  return whole;
};
let caught;
try { f(2.5); } catch (e) { caught = e; }
if (f(1.5) !== 1 || caught !== 2) {
  console.log(caught);
  process.exit(1);
}
