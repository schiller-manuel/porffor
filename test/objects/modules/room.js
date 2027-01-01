export const fill = (o, n) => {
  for (let i = 0; i < n; i++) o['k' + i] = i;
  return o;
};
export const holder = n => {
  const made = { inner: {} };
  fill(made.inner, n);
  return made;
};
