import { tzData } from './temporal-data.js';

export default String.raw`
const T$fmod = (x, d) => {
  const r = x % d;
  return r < 0 ? r + d : r + 0;
};
const T$isLeapYear = y => (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
const T$daysInMonth = (y, m) => {
  if (m === 2) return T$isLeapYear(y) ? 29 : 28;
  if (m === 4 || m === 6 || m === 9 || m === 11) return 30;
  return 31;
};
// d may be outside the month
const T$epochDays = (y, m, d) => {
  const yy = m <= 2 ? y - 1 : y;
  const era = Math.floor(yy / 400);
  const yoe = yy - era * 400;
  const mp = m > 2 ? m - 3 : m + 9;
  const doy = Math.floor((153 * mp + 2) / 5) + d - 1;
  const doe = yoe * 365 + Math.floor(yoe / 4) - Math.floor(yoe / 100) + doy;
  return era * 146097 + doe - 719468;
};
const T$epochDaysToDate = z => {
  z += 719468;
  const era = Math.floor(z / 146097);
  const doe = z - era * 146097;
  const yoe = Math.floor((doe - Math.floor(doe / 1460) + Math.floor(doe / 36524) - Math.floor(doe / 146096)) / 365);
  const doy = doe - (365 * yoe + Math.floor(yoe / 4) - Math.floor(yoe / 100));
  const mp = Math.floor((5 * doy + 2) / 153);
  const d = doy - Math.floor((153 * mp + 2) / 5) + 1;
  const m = mp < 10 ? mp + 3 : mp - 9;
  return { year: yoe + era * 400 + (m <= 2 ? 1 : 0) + 0, month: m, day: d };
};
const T$asciiLower = s => {
  let out = '';
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i);
    out += (c >= 65 && c <= 90) ? String.fromCharCode(c + 32) : s[i];
  }
  return out;
};
const T$B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';

// posix sign: positive means west of utc
const T$posixOffset = (s, st) => {
  let sign = 1;
  if (s[st.i] === '+') st.i++;
  else if (s[st.i] === '-') {
    sign = -1;
    st.i++;
  }
  let parts = [ 0, 0, 0 ], k = 0, cur = '';
  while (st.i < s.length) {
    const c = s[st.i];
    if (c >= '0' && c <= '9') cur += c;
    else if (c === ':') {
      parts[k++] = Number(cur);
      cur = '';
    } else break;
    st.i++;
  }
  parts[k] = Number(cur);
  return sign * (parts[0] * 3600 + parts[1] * 60 + parts[2]);
};
const T$posixName = (s, st) => {
  if (s[st.i] === '<') {
    st.i = s.indexOf('>', st.i) + 1;
    return;
  }
  while (st.i < s.length && ((s[st.i] >= 'A' && s[st.i] <= 'Z') || (s[st.i] >= 'a' && s[st.i] <= 'z'))) st.i++;
};
const T$posixDate = (s, st) => {
  let r;
  if (s[st.i] === 'M') {
    st.i++;
    const p = [];
    let cur = '';
    while (st.i < s.length && s[st.i] !== ',' && s[st.i] !== '/') {
      if (s[st.i] === '.') {
        p.push(Number(cur));
        cur = '';
      } else cur += s[st.i];
      st.i++;
    }
    p.push(Number(cur));
    r = { type: 0, m: p[0], w: p[1], d: p[2] };
  } else if (s[st.i] === 'J') {
    st.i++;
    let cur = '';
    while (st.i < s.length && s[st.i] >= '0' && s[st.i] <= '9') cur += s[st.i++];
    r = { type: 1, n: Number(cur) };
  } else {
    let cur = '';
    while (st.i < s.length && s[st.i] >= '0' && s[st.i] <= '9') cur += s[st.i++];
    r = { type: 2, n: Number(cur) };
  }
  r.time = 7200;
  if (s[st.i] === '/') {
    st.i++;
    // time may be negative or exceed 24h; the sign here is not inverted
    r.time = T$posixOffset(s, st);
  }
  return r;
};
const T$posixParse = s => {
  if (s === '') return null;
  const st = { i: 0 };
  T$posixName(s, st);
  const std = 0 - T$posixOffset(s, st);
  if (st.i >= s.length) return { std, dst: undefined, start: undefined, end: undefined, from: 0, to: 0, dstFrom: 0, dstTo: 0 };
  T$posixName(s, st);
  let dst = std + 3600;
  if (st.i < s.length && s[st.i] !== ',') dst = 0 - T$posixOffset(s, st);
  if (s[st.i] !== ',') return { std, dst: undefined, start: undefined, end: undefined, from: 0, to: 0, dstFrom: 0, dstTo: 0 };
  st.i++;
  const start = T$posixDate(s, st);
  st.i++;
  const end = T$posixDate(s, st);
  return { std, dst, start, end, from: 0, to: 0, dstFrom: 0, dstTo: 0 };
};
const T$posixDay = (y, r) => {
  if (r.type === 0) {
    const first = T$epochDays(y, r.m, 1);
    const dowFirst = T$fmod(first + 4, 7); // 0 = sunday
    let day = first + T$fmod(r.d - dowFirst, 7) + (r.w - 1) * 7;
    if (r.w === 5) {
      const dim = T$daysInMonth(y, r.m);
      while (day - first >= dim) day -= 7;
    }
    return day;
  }
  if (r.type === 1) {
    // 1..365, feb 29 never counted
    let n = r.n;
    if (T$isLeapYear(y) && n >= 60) n++;
    return T$epochDays(y, 1, 1) + n - 1;
  }
  return T$epochDays(y, 1, 1) + r.n;
};
const T$posixYear = (rule, y) => {
  const s = T$posixDay(y, rule.start) * 86400 + rule.start.time - rule.std;
  const e = T$posixDay(y, rule.end) * 86400 + rule.end.time - rule.dst;
  return [ s, e ];
};
const T$posixOffsetAt = (rule, sec) => {
  if (rule.dst === undefined) return rule.std;
  // mostly the same year as last time
  if (!(sec >= rule.from && sec < rule.to)) {
    const y = T$epochDaysToDate(Math.floor((sec + rule.std) / 86400)).year, t = T$posixYear(rule, y);
    rule.from = T$epochDays(y, 1, 1) * 86400 - rule.std;
    rule.to = T$epochDays(y + 1, 1, 1) * 86400 - rule.std;
    rule.dstFrom = t[0];
    rule.dstTo = t[1];
  }
  const from = rule.dstFrom, to = rule.dstTo;
  if (from < to) return sec >= from && sec < to ? rule.dst : rule.std;
  return sec >= to && sec < from ? rule.std : rule.dst;
};
const T$posixTransition = (rule, sec, dir) => {
  if (rule.dst === undefined) return null;
  const y = T$epochDaysToDate(Math.floor(sec / 86400)).year;
  let best = null;
  for (let k = -1; k <= 1; k++) {
    const t = T$posixYear(rule, y + k);
    for (let j = 0; j < 2; j++) {
      const v = t[j];
      if (dir > 0 ? v > sec && (best === null || v < best) : v < sec && (best === null || v > best)) best = v;
    }
  }
  return best;
};

let T$TZ_INDEX = null, T$TZ_FOUND = null, T$TZ_PARTS = null;
// group: where the names of that zone start, -1 for utc. zone: undefined until needed
const T$tzIndex = () => {
  if (T$TZ_INDEX !== null) return T$TZ_INDEX;
  const idx = new Map();
  const entries = T$TZ_NAMES.split(';');
  let group = 0;
  for (let i = 0; i < entries.length; i++) {
    const e = entries[i];
    const ids = e.slice(e.indexOf(':') + 1).split(',');
    for (let j = 0; j < ids.length; j++) idx.set(T$asciiLower(ids[j]), { id: ids[j], group, zone: undefined });
    group += e.length + 1;
  }
  const utc = T$TZ_UTC.split(',');
  for (let j = 0; j < utc.length; j++) idx.set(T$asciiLower(utc[j]), { id: utc[j], group: -1, zone: null });
  T$TZ_INDEX = idx;
  return idx;
};
// where a list has a name in its usual spelling, or -1
const T$tzFind = (names, id) => {
  if (id === '' || id.indexOf(',') !== -1 || id.indexOf(';') !== -1 || id.indexOf(':') !== -1) return -1;
  for (let at = names.indexOf(id); at !== -1; at = names.indexOf(id, at + 1)) {
    const before = names[at - 1], after = names[at + id.length];
    if ((before === ':' || before === ',' || before === undefined) && (after === ',' || after === ';' || after === undefined)) return at;
  }
  return -1;
};
const T$tzEntry = id => {
  if (T$TZ_FOUND === null) T$TZ_FOUND = new Map();
  let r = T$TZ_FOUND.get(id);
  if (r !== undefined) return r;
  // names in their usual spelling don't need the index of all names
  const at = T$tzFind(T$TZ_NAMES, id), utc = T$tzFind(T$TZ_UTC, id);
  if (at !== -1) r = { id: T$TZ_NAMES.slice(at, at + id.length), group: T$TZ_NAMES.lastIndexOf(';', at) + 1, zone: undefined };
  else if (utc !== -1) r = { id: T$TZ_UTC.slice(utc, utc + id.length), group: -1, zone: null };
  else r = T$tzIndex().get(T$asciiLower(id));
  if (r !== undefined) T$TZ_FOUND.set(id, r);
  return r;
};
// a name as it is usually spelled
const T$tzLookup = id => {
  const r = T$tzEntry(id);
  return r === undefined ? undefined : r.id;
};
// null for utc
const T$tzZone = tz => {
  const r = T$tzEntry(tz);
  if (r.zone !== undefined) return r.zone;
  if (T$TZ_PARTS === null) T$TZ_PARTS = T$TZ_DATA.split(';');
  let p = 0;
  const s = T$TZ_PARTS[Number(T$TZ_NAMES.slice(r.group, T$TZ_NAMES.indexOf(':', r.group)))];
  const read = () => {
    let v = 0, mul = 1;
    for (;;) {
      const d = T$B64.indexOf(s[p++]);
      v += (d & 31) * mul;
      mul *= 32;
      if (d < 32) break;
    }
    return v % 2 === 0 ? v / 2 : -(v + 1) / 2;
  };
  const nOffs = read();
  const offsTable = [];
  for (let i = 0; i < nOffs; i++) offsTable.push(read());
  const n = read();
  const trans = [], offs = [];
  let t = 0;
  for (let i = 0; i < n; i++) {
    const v = read();
    let d;
    if (v % 2 === 0) d = v / 2 * 60;
    else d = v > 0 ? (v - 1) / 2 : (v + 1) / 2;
    t += d;
    trans.push(t);
    offs.push(offsTable[T$B64.indexOf(s[p++])]);
  }
  return r.zone = { trans, offs, initial: offsTable[0], rule: T$posixParse(s.slice(s.indexOf('|') + 1)) };
};
const T$tzOffsetSec = (z, sec) => {
  const tr = z.trans, n = tr.length;
  if (n === 0 || sec >= tr[n - 1]) {
    if (z.rule !== null) return T$posixOffsetAt(z.rule, sec);
    return n === 0 ? z.initial : z.offs[n - 1];
  }
  if (sec < tr[0]) return z.initial;
  let lo = 0, hi = n - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (tr[mid] <= sec) lo = mid;
    else hi = mid - 1;
  }
  return z.offs[lo];
};

// process.env.TZ can change it. T$SYSTEM_LOCAL: Date has it as local time (utc instead of zones not known here)
let T$SYSTEM_EPOCH = -1, T$SYSTEM_TZ = 'UTC', T$SYSTEM_LOCAL = false;
const T$systemZone = () => {
  const epoch = __Porffor_date_zoneEpoch();
  if (epoch === T$SYSTEM_EPOCH) return T$SYSTEM_TZ;
  T$SYSTEM_EPOCH = epoch;
  const id = T$tzLookup(__Porffor_date_zoneId());
  T$SYSTEM_LOCAL = id !== undefined && id !== 'Factory';
  return T$SYSTEM_TZ = T$SYSTEM_LOCAL ? id : 'UTC';
};

${tzData}
`;
