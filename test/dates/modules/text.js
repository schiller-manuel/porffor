import { key } from './calendar.js';

export const record = (name, at) => ({ name, at });
export const save = x => JSON.stringify(x);
export const load = text => JSON.parse(text, (k, v) => k === 'at' ? new Date(v) : v);
export const label = (d, locale) => `${key(d)} ${d.toLocaleDateString(locale)} ${d.toLocaleTimeString(locale)}`;
export const setZone = zone => {
  process.env.TZ = zone;
};
