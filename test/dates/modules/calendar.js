export class Day extends Date {
  constructor(year, month, day) {
    super(year, month, day);
  }
  next() {
    const to = new Day(this.getFullYear(), this.getMonth(), this.getDate());
    to.setDate(to.getDate() + 1);
    return to;
  }
}
export const daysBetween = (a, b) => Math.round((b - a) / 864e5);
export const key = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const monthOf = d => {
  const first = new Date(d.getFullYear(), d.getMonth(), 1), days = [];
  for (const at = new Date(first); at.getMonth() === first.getMonth(); at.setDate(at.getDate() + 1)) days.push(key(at));
  return days;
};
