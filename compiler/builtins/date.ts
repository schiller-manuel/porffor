// time values are whole numbers of ms, porf_date_ms and porf_date_day count from long before the first one

// 21.4.1.3 Day (t)
// https://tc39.es/ecma262/multipage/numbers-and-dates.html#sec-day
// 1. Return 𝔽(floor(ℝ(t / msPerDay))).
export const __ecma262_Day = (t: f64): f64 => {
  let out: f64 = 0;
  Porffor.c`${out} = (f64)((i32)porf_date_day(${t}) - PORF_DATE_DAYS);`;
  return out;
};

// 21.4.1.4 TimeWithinDay (t)
// https://tc39.es/ecma262/multipage/numbers-and-dates.html#sec-day
// 1. Return 𝔽(ℝ(t) modulo ℝ(msPerDay)).
export const __ecma262_TimeWithinDay = (t: f64): f64 => {
  let out: f64 = 0;
  Porffor.c`${out} = (f64)(porf_date_ms(${t}) % 86400000u);`;
  return out;
};

// 21.4.1.8 YearFromTime (t)
// https://tc39.es/ecma262/multipage/numbers-and-dates.html#sec-yearfromtime
export const __ecma262_YearFromTime = (t: f64): f64 => {
  let out: f64 = 0;
  Porffor.c`${out} = porf_date_ymd(porf_date_day(${t})).year;`;
  return out;
};

// 21.4.1.11 MonthFromTime (t)
// https://tc39.es/ecma262/multipage/numbers-and-dates.html#sec-monthfromtime
export const __ecma262_MonthFromTime = (t: f64): f64 => {
  let out: f64 = 0;
  Porffor.c`${out} = porf_date_ymd(porf_date_day(${t})).month;`;
  return out;
};

// 21.4.1.12 DateFromTime (t)
// https://tc39.es/ecma262/multipage/numbers-and-dates.html#sec-datefromtime
export const __ecma262_DateFromTime = (t: f64): f64 => {
  let out: f64 = 0;
  Porffor.c`${out} = porf_date_ymd(porf_date_day(${t})).date;`;
  return out;
};

// 21.4.1.13 WeekDay (t)
// https://tc39.es/ecma262/multipage/numbers-and-dates.html#sec-weekday
// 1. Return 𝔽(ℝ(Day(t) + 4𝔽) modulo 7).
export const __ecma262_WeekDay = (t: f64): f64 => {
  let out: f64 = 0;
  Porffor.c`${out} = porf_date_weekday(porf_date_day(${t}));`;
  return out;
};

// 21.4.1.14 HourFromTime (t)
// https://tc39.es/ecma262/multipage/numbers-and-dates.html#sec-hourfromtime
// 1. Return 𝔽(floor(ℝ(t / msPerHour)) modulo HoursPerDay).
export const __ecma262_HourFromTime = (t: f64): f64 => {
  let out: f64 = 0;
  Porffor.c`${out} = (u32)(porf_date_ms(${t}) % 86400000u) / 3600000u;`;
  return out;
};

// 21.4.1.15 MinFromTime (t)
// https://tc39.es/ecma262/multipage/numbers-and-dates.html#sec-minfromtime
// 1. Return 𝔽(floor(ℝ(t / msPerMinute)) modulo MinutesPerHour).
export const __ecma262_MinFromTime = (t: f64): f64 => {
  let out: f64 = 0;
  Porffor.c`${out} = (u32)(porf_date_ms(${t}) % 3600000u) / 60000u;`;
  return out;
};

// 21.4.1.16 SecFromTime (t)
// https://tc39.es/ecma262/multipage/numbers-and-dates.html#sec-secfromtime
// 1. Return 𝔽(floor(ℝ(t / msPerSecond)) modulo SecondsPerMinute).
export const __ecma262_SecFromTime = (t: f64): f64 => {
  let out: f64 = 0;
  Porffor.c`${out} = (u32)(porf_date_ms(${t}) % 60000u) / 1000u;`;
  return out;
};

// 21.4.1.17 msFromTime (t)
// https://tc39.es/ecma262/multipage/numbers-and-dates.html#sec-msfromtime
// 1. Return 𝔽(ℝ(t) modulo ℝ(msPerSecond)).
export const __ecma262_msFromTime = (t: f64): f64 => {
  let out: f64 = 0;
  Porffor.c`${out} = (u32)(porf_date_ms(${t}) % 1000u);`;
  return out;
};

// the local time zone's id, or '' when unknown
export const __Porffor_date_zoneId = (): bytestring => {
  let out: bytestring = '';
  Porffor.c`{ char buf[256]; ${out} = porf_bstr_of(buf, (u32)porf_local_zone_id(buf, 256)); }`;
  return out;
};

// another number after every change of the local time zone
export const __Porffor_date_zoneEpoch = (): i32 => {
  let out: i32 = 0;
  Porffor.c`${out} = porf_tz_epoch;`;
  return out;
};

// what local time is ahead of utc at t, in seconds
export const __Porffor_date_zoneOffset = (t: f64): f64 => {
  let out: f64 = 0;
  Porffor.c`${out} = (porf_local_time(${t}) - ${t}) / 1000.0;`;
  return out;
};

// a date by a plan (see intl.js), offset in seconds
export const __Porffor_date_format = (plan: bytestring, t: f64, offset: f64): bytestring => {
  let out: bytestring = '';
  Porffor.c`${out} = porf_date_format(porf_jv_ptr(${plan}), ${t}, ${offset} * 1000.0);`;
  return out;
};

// 21.4.1.25 LocalTime (t), for finite t
// https://tc39.es/ecma262/multipage/numbers-and-dates.html#sec-localtime
export const __ecma262_LocalTime = (t: f64): f64 => {
  let out: f64 = 0;
  Porffor.c`${out} = porf_local_time(${t});`;
  return out;
};

// 21.4.1.26 UTC (t)
// https://tc39.es/ecma262/multipage/numbers-and-dates.html#sec-utc-t
// 1. If t is not finite, return NaN.
export const __ecma262_UTC = (t: f64): f64 => {
  let out: f64 = 0;
  Porffor.c`${out} = porf_utc_time(${t});`;
  return out;
};

// 21.4.1.27 MakeTime (hour, min, sec, ms)
// https://tc39.es/ecma262/multipage/numbers-and-dates.html#sec-maketime
export const __ecma262_MakeTime = (hour: f64, min: f64, sec: f64, ms: f64): f64 => {
  let out: f64 = 0;
  Porffor.c`${out} = porf_make_time(${hour}, ${min}, ${sec}, ${ms});`;
  return out;
};

// 21.4.1.28 MakeDay (year, month, date)
// https://tc39.es/ecma262/multipage/numbers-and-dates.html#sec-makeday
export const __ecma262_MakeDay = (year: f64, month: f64, date: f64): f64 => {
  let out: f64 = 0;
  Porffor.c`${out} = porf_make_day(${year}, ${month}, ${date});`;
  return out;
};

// 21.4.1.29 MakeDate (day, time)
// https://tc39.es/ecma262/multipage/numbers-and-dates.html#sec-makedate
export const __ecma262_MakeDate = (day: f64, time: f64): f64 => {
  // 1. If day is not finite or time is not finite, return NaN.
  // 2. Let tv be day × msPerDay + time.
  const tv: f64 = day * 86400000 + time;

  // 3. If tv is not finite, return NaN.
  if (!Number.isFinite(tv)) return NaN;

  // 4. Return tv.
  return tv;
};

// 21.4.1.30 MakeFullYear (year)
// https://tc39.es/ecma262/multipage/numbers-and-dates.html#sec-makefullyear
export const __ecma262_MakeFullYear = (year: f64): f64 => {
  // 1. If year is NaN, return NaN.
  // 2. Let truncated be ! ToIntegerOrInfinity(year).
  let truncated: f64 = 0;
  Porffor.c`${truncated} = porf_date_whole(${year});`;

  // 3. If truncated is in the inclusive interval from 0 to 99, return 1900𝔽 + 𝔽(truncated).
  if (Porffor.fastAnd(truncated >= 0, truncated <= 99)) return 1900 + truncated;

  // 4. Return 𝔽(truncated).
  return truncated;
};

// 21.4.1.31 TimeClip (time)
// https://tc39.es/ecma262/multipage/numbers-and-dates.html#sec-timeclip
// 1. If time is not finite, return NaN.
// 2. If abs(ℝ(time)) > 8.64 × 10**15, return NaN.
// 3. Return 𝔽(! ToIntegerOrInfinity(time)).
export const __ecma262_TimeClip = (time: f64): f64 => {
  let out: f64 = 0;
  Porffor.c`${out} = porf_time_clip(${time});`;
  return out;
};


// 21.4.3.1 Date.now ()
// https://tc39.es/ecma262/multipage/numbers-and-dates.html#sec-date.now
// This function returns the time value designating the UTC date and time of the occurrence of the call to it.
export const __Date_now = (): i64 => {
  let ms: number = 0;
  Porffor.c`${ms} = porf_date_now();`;
  return ms;
};

// 21.4.3.4 Date.UTC (year [, month [, date [, hours [, minutes [, seconds [, ms ]]]]]])
// https://tc39.es/ecma262/multipage/numbers-and-dates.html#sec-date.utc
export const __Date_UTC = function (_argc: i32, year: unknown, month: unknown, date: unknown, hours: unknown, minutes: unknown, seconds: unknown, ms: unknown): i64 | NaN {
  // 1. Let y be ? ToNumber(year).
  const y: number = ecma262.ToNumber(year);

  // 2. If month is present, let m be ? ToNumber(month); else let m be +0𝔽.
  let m: number = 0;
  if (_argc >= 2) m = ecma262.ToNumber(month);

  // 3. If date is present, let dt be ? ToNumber(date); else let dt be 1𝔽.
  let dt: number = 1;
  if (_argc >= 3) dt = ecma262.ToNumber(date);

  // 4. If hours is present, let h be ? ToNumber(hours); else let h be +0𝔽.
  let h: number = 0;
  if (_argc >= 4) h = ecma262.ToNumber(hours);

  // 5. If minutes is present, let min be ? ToNumber(minutes); else let min be +0𝔽.
  let min: number = 0;
  if (_argc >= 5) min = ecma262.ToNumber(minutes);

  // 6. If seconds is present, let s be ? ToNumber(seconds); else let s be +0𝔽.
  let s: number = 0;
  if (_argc >= 6) s = ecma262.ToNumber(seconds);

  // 7. If ms is present, let milli be ? ToNumber(ms); else let milli be +0𝔽.
  let milli: number = 0;
  if (_argc >= 7) milli = ecma262.ToNumber(ms);

  // 8. Let yr be MakeFullYear(y).
  // 9. Return TimeClip(MakeDate(MakeDay(yr, m, dt), MakeTime(h, min, s, milli))).
  return __ecma262_TimeClip(__ecma262_MakeDate(
    __ecma262_MakeDay(__ecma262_MakeFullYear(y), m, dt),
    __ecma262_MakeTime(h, min, s, milli)
  ));
};


// other formats, like v8's legacy parser
export const __Porffor_date_parseLegacy = (string: bytestring): f64 => {
  let ptr: i32 = Porffor.IR.ptr(string);
  const end: i32 = ptr + string.length;

  // numbers that are not times or offsets
  let first: number = 1;
  let second: number = 1;
  let third: number = 1;
  let days: i32 = 0;
  let namedMonth: number = 0;

  let h: number = 0;
  let min: number = 0;
  let s: number = 0;
  let ms: number = 0;
  let times: i32 = 0;
  let pm: i32 = -1;

  let zone: boolean = false;
  let zoneSign: number = 1;
  let zoneH: number = 0;
  let zoneMin: number = 0;
  let zoneMinNext: boolean = false;

  let numbers: boolean = false;
  while (ptr < end) {
    const chr: i32 = Porffor.IR.loadU8(ptr, 4);

    if (Porffor.fastAnd(chr >= 48, chr <= 57)) {
      numbers = true;
      let n: number = 0;
      while (ptr < end) {
        const d: i32 = Porffor.IR.loadU8(ptr, 4) - 48;
        if (Porffor.fastOr(d < 0, d > 9)) break;
        n = n * 10 + d;
        ptr++;
      }

      const next: i32 = ptr < end ? Porffor.IR.loadU8(ptr, 4) : 32;
      const minuteOrSecond: boolean = Porffor.fastAnd(Porffor.fastOr(times == 1, times == 2), n < 60);
      if (next == 58) { // :
        if (times == 0) h = n;
          else if (times == 1) min = n;
          else if (times == 2) s = n;
          else return NaN;
        times++;
        ptr++;
      } else if (zoneMinNext) {
        zoneMin = n;
        zoneMinNext = false;
      } else if (minuteOrSecond) {
        if (times == 1) min = n;
          else s = n;
        if (Porffor.fastAnd(times == 2, next == 46)) { // .
          ptr++;
          const start: i32 = ptr;
          let scale: number = 100;
          while (ptr < end) {
            const d: i32 = Porffor.IR.loadU8(ptr, 4) - 48;
            if (Porffor.fastOr(d < 0, d > 9)) break;
            ms += d * scale;
            scale = Math.floor(scale / 10);
            ptr++;
          }
          if (ptr == start) return NaN;
        } else if (Porffor.fastAnd(next > 32, next != 160, next != 43, next != 45, (next | 32) != 122)) return NaN; // nbsp + - z
        times = 4;
      } else {
        if (days == 0) first = n;
          else if (days == 1) second = n;
          else if (days == 2) third = n;
          else return NaN;
        days++;
        if (next == 45) ptr++; // -
      }
      continue;
    }

    // a word, all chars from A on but nbsp
    if (Porffor.fastAnd(chr >= 65, chr != 160)) {
      const word: i32 = ptr;
      while (ptr < end) {
        const c: i32 = Porffor.IR.loadU8(ptr, 4);
        if (Porffor.fastOr(c < 65, c == 160)) break;
        ptr++;
      }
      const len: i32 = ptr - word;
      const c0: i32 = chr | 32;
      const c1: i32 = len > 1 ? Porffor.IR.loadU8(word, 5) | 32 : 0;
      const c2: i32 = len > 2 ? Porffor.IR.loadU8(word, 6) | 32 : 0;

      let month: number = 0;
      const months: bytestring = 'janfebmaraprmayjunjulaugsepoctnovdec';
      for (let k: i32 = 0; k < 12; k++) {
        const p: i32 = Porffor.IR.ptr(months) + k * 3;
        if (Porffor.fastAnd(Porffor.IR.loadU8(p, 4) == c0, Porffor.IR.loadU8(p, 5) == c1, Porffor.IR.loadU8(p, 6) == c2)) month = k + 1;
      }
      if (month > 0) {
        namedMonth = month;
        if (Porffor.fastAnd(ptr < end, Porffor.IR.loadU8(ptr, 4) == 45)) ptr++; // -
        continue;
      }

      if (Porffor.fastAnd(times > 0, len == 2, c1 == 109, Porffor.fastOr(c0 == 97, c0 == 112))) { // am pm
        pm = c0 == 112 ? 1 : 0;
        continue;
      }

      const us: number = c0 == 101 ? 5 : c0 == 99 ? 6 : c0 == 109 ? 7 : c0 == 112 ? 8 : 0;
      const usZone: boolean = Porffor.fastAnd(len == 3, us != 0, Porffor.fastOr(c1 == 115, c1 == 100), c2 == 116); // est pdt ...
      const utc: boolean = Porffor.fastOr(
        Porffor.fastAnd(len == 1, c0 == 122), // z
        Porffor.fastAnd(c0 == 117, c1 == 116, Porffor.fastOr(len == 2, Porffor.fastAnd(len == 3, c2 == 99))), // ut utc
        Porffor.fastAnd(len == 3, c0 == 103, c1 == 109, c2 == 116)); // gmt
      if (Porffor.fastAnd(numbers, Porffor.fastOr(usZone, utc))) {
        zone = true;
        zoneSign = usZone ? -1 : 1;
        zoneH = 0;
        if (usZone) zoneH = c1 == 100 ? us - 1 : us;
        zoneMin = 0;
        continue;
      }

      // other words only go before numbers
      if (numbers) return NaN;
      if (ptr < end) if (Porffor.fastAnd(Porffor.IR.loadU8(ptr, 4) >= 48, Porffor.IR.loadU8(ptr, 4) <= 57)) return NaN;
      continue;
    }

    ptr++;
    if (Porffor.fastOr(chr == 43, chr == 45)) { // + -
      if (times == 0) if (!zone || zoneH != 0 || zoneMin != 0) {
        if (numbers) return NaN;
        continue;
      }

      const start: i32 = ptr;
      let n: number = 0;
      while (ptr < end) {
        const d: i32 = Porffor.IR.loadU8(ptr, 4) - 48;
        if (Porffor.fastOr(d < 0, d > 9)) break;
        n = n * 10 + d;
        ptr++;
      }
      const digits: i32 = ptr - start;
      zone = true;
      zoneSign = 1;
      if (chr == 45) zoneSign = -1;
      zoneH = n;
      zoneMin = 0;
      if (Porffor.fastAnd(ptr < end, Porffor.IR.loadU8(ptr, 4) == 58)) { // :
        zoneMinNext = true;
      } else if (Porffor.fastOr(digits == 3, digits == 4)) {
        zoneH = Math.floor(n / 100);
        zoneMin = n % 100;
      } else if (Porffor.fastOr(digits == 0, digits > 4)) return NaN;
      continue;
    }

    if (chr == 41) if (numbers) return NaN; // )
    if (chr == 40) { // ( comment )
      let open: i32 = 1;
      while (Porffor.fastAnd(ptr < end, open > 0)) {
        const c: i32 = Porffor.IR.loadU8(ptr++, 4);
        if (c == 40) open++;
          else if (c == 41) open--;
      }
    }
  }

  if (days == 0) return NaN;

  let y: number;
  let m: number;
  let dt: number;
  const yearFirst: boolean = Porffor.fastOr(first < 1, first > 31);
  if (namedMonth > 0) {
    m = namedMonth;
    y = yearFirst ? first : second;
    dt = yearFirst ? second : first;
  } else {
    y = yearFirst ? first : third;
    m = yearFirst ? second : first;
    dt = yearFirst ? third : second;
  }
  if (y < 50) y += 2000;
    else if (y < 100) y += 1900;
  if (Porffor.fastOr(m < 1, m > 12, dt < 1, dt > 31)) return NaN;

  if (pm >= 0) {
    if (h > 12) return NaN;
    h = h % 12 + pm * 12;
  }
  if (Porffor.fastOr(h > 24, min > 59, s > 59, Porffor.fastAnd(h == 24, min + s + ms > 0))) return NaN;

  const t: number = __ecma262_MakeDate(__ecma262_MakeDay(y, m - 1, dt), __ecma262_MakeTime(h, min, s, ms));
  if (!zone) return __ecma262_TimeClip(__ecma262_UTC(t));
  return __ecma262_TimeClip(t - zoneSign * (zoneH * 60 + zoneMin) * 60000);
};

// 21.4.3.2 Date.parse (string)
// https://tc39.es/ecma262/multipage/numbers-and-dates.html#sec-date.parse
export const __Date_parse = (string: any): i64 | NaN => {
  let str: any = ecma262.ToString(string);
  if (Porffor.type(str) == Porffor.TYPES.string) {
    // dates are ascii, but \u202f and the like can separate them and all others count as letters
    const wide: string = str;
    const len: i32 = wide.length;
    const bytes: bytestring = Porffor.malloc(4 + len);
    bytes.length = len;
    for (let i: i32 = 0; i < len; i++) {
      const c: i32 = wide.charCodeAt(i);
      Porffor.IR.storeU8(Porffor.IR.ptr(bytes) + i, 4, c < 256 ? c : __Porffor_string_isSpace(c) ? 32 : 95);
    }
    str = bytes;
  }

  // Date Time String Format
  let t: f64 = 0;
  Porffor.c`${t} = porf_date_parse_iso(porf_jv_ptr(${str}));`;
  if (t == t) return t;
  return __Porffor_date_parseLegacy(str);
};


export const __Porffor_date_read = (date: any): f64 => {
  if (Porffor.type(date) != Porffor.TYPES.date) throw TypeError('Date prototype methods require this to be a Date object');
  return Porffor.IR.loadF64(date, 0);
};

export const __Porffor_date_write = (date: any, val: f64) => {
  if (Porffor.type(date) != Porffor.TYPES.date) throw TypeError('Date prototype methods require this to be a Date object');
  Porffor.IR.storeF64(date, 0, val);
};


// 21.4.4 Properties of the Date Prototype Object
// https://tc39.es/ecma262/multipage/numbers-and-dates.html#sec-properties-of-the-date-prototype-object

// 21.4.4.2 Date.prototype.getDate ()
// https://tc39.es/ecma262/multipage/numbers-and-dates.html#sec-date.prototype.getdate
export const __Date_prototype_getDate = function (this: any): u8 | NaN {
  // 1. Let dateObject be the this value.
  // 2. Perform ? RequireInternalSlot(dateObject, [[DateValue]]).
  // 3. Let t be dateObject.[[DateValue]].
  const t: number = __Porffor_date_read(this);

  // 4. If t is NaN, return NaN.
  if (Number.isNaN(t)) return NaN;

  // 5. Return DateFromTime(LocalTime(t)).
  return __ecma262_DateFromTime(__ecma262_LocalTime(t));
};

// 21.4.4.3 Date.prototype.getDay ()
// https://tc39.es/ecma262/multipage/numbers-and-dates.html#sec-date.prototype.getday
export const __Date_prototype_getDay = function (this: any): u8 | NaN {
  // 1. Let dateObject be the this value.
  // 2. Perform ? RequireInternalSlot(dateObject, [[DateValue]]).
  // 3. Let t be dateObject.[[DateValue]].
  const t: number = __Porffor_date_read(this);

  // 4. If t is NaN, return NaN.
  if (Number.isNaN(t)) return NaN;

  // 5. Return WeekDay(LocalTime(t)).
  return __ecma262_WeekDay(__ecma262_LocalTime(t));
};

// 21.4.4.4 Date.prototype.getFullYear ()
// https://tc39.es/ecma262/multipage/numbers-and-dates.html#sec-date.prototype.getfullyear
export const __Date_prototype_getFullYear = function (this: any): i32 | NaN {
  // 1. Let dateObject be the this value.
  // 2. Perform ? RequireInternalSlot(dateObject, [[DateValue]]).
  // 3. Let t be dateObject.[[DateValue]].
  const t: number = __Porffor_date_read(this);

  // 4. If t is NaN, return NaN.
  if (Number.isNaN(t)) return NaN;

  // 5. Return YearFromTime(LocalTime(t)).
  return __ecma262_YearFromTime(__ecma262_LocalTime(t));
};

// B.2.3.1 Date.prototype.getYear ()
// https://tc39.es/ecma262/multipage/additional-ecmascript-features-for-web-browsers.html#sec-date.prototype.getyear
export const __Date_prototype_getYear = function (this: any): i32 | NaN {
  // 1. Let dateObj be the this value.
  // 2. Perform ? RequireInternalSlot(dateObj, [[DateValue]]).
  // 3. Let tv be dateObj.[[DateValue]].
  const tv: number = __Porffor_date_read(this);

  // 4. If tv is NaN, return NaN.
  if (Number.isNaN(tv)) return NaN;

  // 5. Return YearFromTime(LocalTime(tv)) - 1900.
  return __ecma262_YearFromTime(__ecma262_LocalTime(tv)) - 1900;
};

// 21.4.4.5 Date.prototype.getHours ()
// https://tc39.es/ecma262/multipage/numbers-and-dates.html#sec-date.prototype.gethours
export const __Date_prototype_getHours = function (this: any): u8 | NaN {
  // 1. Let dateObject be the this value.
  // 2. Perform ? RequireInternalSlot(dateObject, [[DateValue]]).
  // 3. Let t be dateObject.[[DateValue]].
  const t: number = __Porffor_date_read(this);

  // 4. If t is NaN, return NaN.
  if (Number.isNaN(t)) return NaN;

  // 5. Return HourFromTime(LocalTime(t)).
  return __ecma262_HourFromTime(__ecma262_LocalTime(t));
};

// 21.4.4.6 Date.prototype.getMilliseconds ()
// https://tc39.es/ecma262/multipage/numbers-and-dates.html#sec-date.prototype.getmilliseconds
export const __Date_prototype_getMilliseconds = function (this: any): u16 | NaN {
  // 1. Let dateObject be the this value.
  // 2. Perform ? RequireInternalSlot(dateObject, [[DateValue]]).
  // 3. Let t be dateObject.[[DateValue]].
  const t: number = __Porffor_date_read(this);

  // 4. If t is NaN, return NaN.
  if (Number.isNaN(t)) return NaN;

  // 5. Return msFromTime(LocalTime(t)).
  return __ecma262_msFromTime(__ecma262_LocalTime(t));
};

// 21.4.4.7 Date.prototype.getMinutes ()
// https://tc39.es/ecma262/multipage/numbers-and-dates.html#sec-date.prototype.getminutes
export const __Date_prototype_getMinutes = function (this: any): u8 | NaN {
  // 1. Let dateObject be the this value.
  // 2. Perform ? RequireInternalSlot(dateObject, [[DateValue]]).
  // 3. Let t be dateObject.[[DateValue]].
  const t: number = __Porffor_date_read(this);

  // 4. If t is NaN, return NaN.
  if (Number.isNaN(t)) return NaN;

  // 5. Return MinFromTime(LocalTime(t)).
  return __ecma262_MinFromTime(__ecma262_LocalTime(t));
};

// 21.4.4.8 Date.prototype.getMonth ()
// https://tc39.es/ecma262/multipage/numbers-and-dates.html#sec-date.prototype.getmonth
export const __Date_prototype_getMonth = function (this: any): u8 | NaN {
  // 1. Let dateObject be the this value.
  // 2. Perform ? RequireInternalSlot(dateObject, [[DateValue]]).
  // 3. Let t be dateObject.[[DateValue]].
  const t: number = __Porffor_date_read(this);

  // 4. If t is NaN, return NaN.
  if (Number.isNaN(t)) return NaN;

  // 5. Return MonthFromTime(LocalTime(t)).
  return __ecma262_MonthFromTime(__ecma262_LocalTime(t));
};

// 21.4.4.9 Date.prototype.getSeconds ()
// https://tc39.es/ecma262/multipage/numbers-and-dates.html#sec-date.prototype.getseconds
export const __Date_prototype_getSeconds = function (this: any): u8 | NaN {
  // 1. Let dateObject be the this value.
  // 2. Perform ? RequireInternalSlot(dateObject, [[DateValue]]).
  // 3. Let t be dateObject.[[DateValue]].
  const t: number = __Porffor_date_read(this);

  // 4. If t is NaN, return NaN.
  if (Number.isNaN(t)) return NaN;

  // 5. Return SecFromTime(LocalTime(t)).
  return __ecma262_SecFromTime(__ecma262_LocalTime(t));
};

// 21.4.4.10 Date.prototype.getTime ()
// https://tc39.es/ecma262/multipage/numbers-and-dates.html#sec-date.prototype.gettime
export const __Date_prototype_getTime = function (this: any): i64 | NaN {
  // 1. Let dateObject be the this value.
  // 2. Perform ? RequireInternalSlot(dateObject, [[DateValue]]).
  // 3. Return dateObject.[[DateValue]].
  return __Porffor_date_read(this);
};

// 21.4.4.11 Date.prototype.getTimezoneOffset ()
// https://tc39.es/ecma262/multipage/numbers-and-dates.html#sec-date.prototype.gettimezoneoffset
export const __Date_prototype_getTimezoneOffset = function (this: any): number {
  // 1. Let dateObject be the this value.
  // 2. Perform ? RequireInternalSlot(dateObject, [[DateValue]]).
  // 3. Let t be dateObject.[[DateValue]].
  const t: number = __Porffor_date_read(this);

  // 4. If t is NaN, return NaN.
  if (Number.isNaN(t)) return NaN;

  // 5. Return (t - LocalTime(t)) / msPerMinute.
  // whole minutes like V8
  return ((t - __ecma262_LocalTime(t)) / 60000) | 0;
};

// 21.4.4.12 Date.prototype.getUTCDate ()
// https://tc39.es/ecma262/multipage/numbers-and-dates.html#sec-date.prototype.getutcdate
export const __Date_prototype_getUTCDate = function (this: any): u8 | NaN {
  // 1. Let dateObject be the this value.
  // 2. Perform ? RequireInternalSlot(dateObject, [[DateValue]]).
  // 3. Let t be dateObject.[[DateValue]].
  const t: number = __Porffor_date_read(this);

  // 4. If t is NaN, return NaN.
  if (Number.isNaN(t)) return NaN;

  // 5. Return DateFromTime(t).
  return __ecma262_DateFromTime(t);
};

// 21.4.4.13 Date.prototype.getUTCDay ()
// https://tc39.es/ecma262/multipage/numbers-and-dates.html#sec-date.prototype.getutcday
export const __Date_prototype_getUTCDay = function (this: any): u8 | NaN {
  // 1. Let dateObject be the this value.
  // 2. Perform ? RequireInternalSlot(dateObject, [[DateValue]]).
  // 3. Let t be dateObject.[[DateValue]].
  const t: number = __Porffor_date_read(this);

  // 4. If t is NaN, return NaN.
  if (Number.isNaN(t)) return NaN;

  // 5. Return WeekDay(t).
  return __ecma262_WeekDay(t);
};

// 21.4.4.14 Date.prototype.getUTCFullYear ()
// https://tc39.es/ecma262/multipage/numbers-and-dates.html#sec-date.prototype.getutcfullyear
export const __Date_prototype_getUTCFullYear = function (this: any): i32 | NaN {
  // 1. Let dateObject be the this value.
  // 2. Perform ? RequireInternalSlot(dateObject, [[DateValue]]).
  // 3. Let t be dateObject.[[DateValue]].
  const t: number = __Porffor_date_read(this);

  // 4. If t is NaN, return NaN.
  if (Number.isNaN(t)) return NaN;

  // 5. Return YearFromTime(t).
  return __ecma262_YearFromTime(t);
};

// 21.4.4.15 Date.prototype.getUTCHours ()
// https://tc39.es/ecma262/multipage/numbers-and-dates.html#sec-date.prototype.getutchours
export const __Date_prototype_getUTCHours = function (this: any): u8 | NaN {
  // 1. Let dateObject be the this value.
  // 2. Perform ? RequireInternalSlot(dateObject, [[DateValue]]).
  // 3. Let t be dateObject.[[DateValue]].
  const t: number = __Porffor_date_read(this);

  // 4. If t is NaN, return NaN.
  if (Number.isNaN(t)) return NaN;

  // 5. Return HourFromTime(t).
  return __ecma262_HourFromTime(t);
};

// 21.4.4.16 Date.prototype.getUTCMilliseconds ()
// https://tc39.es/ecma262/multipage/numbers-and-dates.html#sec-date.prototype.getutcmilliseconds
export const __Date_prototype_getUTCMilliseconds = function (this: any): u16 | NaN {
  // 1. Let dateObject be the this value.
  // 2. Perform ? RequireInternalSlot(dateObject, [[DateValue]]).
  // 3. Let t be dateObject.[[DateValue]].
  const t: number = __Porffor_date_read(this);

  // 4. If t is NaN, return NaN.
  if (Number.isNaN(t)) return NaN;

  // 5. Return msFromTime(t).
  return __ecma262_msFromTime(t);
};

// 21.4.4.17 Date.prototype.getUTCMinutes ()
// https://tc39.es/ecma262/multipage/numbers-and-dates.html#sec-date.prototype.getutcminutes
export const __Date_prototype_getUTCMinutes = function (this: any): u8 | NaN {
  // 1. Let dateObject be the this value.
  // 2. Perform ? RequireInternalSlot(dateObject, [[DateValue]]).
  // 3. Let t be dateObject.[[DateValue]].
  const t: number = __Porffor_date_read(this);

  // 4. If t is NaN, return NaN.
  if (Number.isNaN(t)) return NaN;

  // 5. Return MinFromTime(t).
  return __ecma262_MinFromTime(t);
};

// 21.4.4.18 Date.prototype.getUTCMonth ()
// https://tc39.es/ecma262/multipage/numbers-and-dates.html#sec-date.prototype.getutcmonth
export const __Date_prototype_getUTCMonth = function (this: any): u8 | NaN {
  // 1. Let dateObject be the this value.
  // 2. Perform ? RequireInternalSlot(dateObject, [[DateValue]]).
  // 3. Let t be dateObject.[[DateValue]].
  const t: number = __Porffor_date_read(this);

  // 4. If t is NaN, return NaN.
  if (Number.isNaN(t)) return NaN;

  // 5. Return MonthFromTime(t).
  return __ecma262_MonthFromTime(t);
};

// 21.4.4.19 Date.prototype.getUTCSeconds ()
// https://tc39.es/ecma262/multipage/numbers-and-dates.html#sec-date.prototype.getutcseconds
export const __Date_prototype_getUTCSeconds = function (this: any): u8 | NaN {
  // 1. Let dateObject be the this value.
  // 2. Perform ? RequireInternalSlot(dateObject, [[DateValue]]).
  // 3. Let t be dateObject.[[DateValue]].
  const t: number = __Porffor_date_read(this);

  // 4. If t is NaN, return NaN.
  if (Number.isNaN(t)) return NaN;

  // 5. Return SecFromTime(t).
  return __ecma262_SecFromTime(t);
};


// 21.4.4.20 Date.prototype.setDate (date)
// https://tc39.es/ecma262/multipage/numbers-and-dates.html#sec-date.prototype.setdate
export const __Date_prototype_setDate = function (this: any, date: any): i64 | NaN {
  // 1. Let dateObject be the this value.
  // 2. Perform ? RequireInternalSlot(dateObject, [[DateValue]]).
  // 3. Let t be dateObject.[[DateValue]].
  let t: number = __Porffor_date_read(this);

  // 4. Let dt be ? ToNumber(date).
  const dt: number = ecma262.ToNumber(date);

  // 5. If t is NaN, return NaN.
  if (Number.isNaN(t)) return NaN;

  // 6. Set t to LocalTime(t).
  t = __ecma262_LocalTime(t);

  // 7. Let newDate be MakeDate(MakeDay(YearFromTime(t), MonthFromTime(t), dt), TimeWithinDay(t)).
  const newDate: number = __ecma262_MakeDate(__ecma262_MakeDay(__ecma262_YearFromTime(t), __ecma262_MonthFromTime(t), dt), __ecma262_TimeWithinDay(t));

  // 8. Let u be TimeClip(UTC(newDate)).
  const u: number = __ecma262_TimeClip(__ecma262_UTC(newDate));

  // 9. Set dateObject.[[DateValue]] to u.
  __Porffor_date_write(this, u);

  // 10. Return u.
  return u;
};

// 21.4.4.21 Date.prototype.setFullYear (year [, month [, date ]])
// https://tc39.es/ecma262/multipage/numbers-and-dates.html#sec-date.prototype.setfullyear
export const __Date_prototype_setFullYear = function (this: any, _argc: i32, year: any, month: any, date: any): i64 | NaN {
  // 1. Let dateObject be the this value.
  // 2. Perform ? RequireInternalSlot(dateObject, [[DateValue]]).
  // 3. Let t be dateObject.[[DateValue]].
  let t: number = __Porffor_date_read(this);

  // 4. Let y be ? ToNumber(year).
  const y: number = ecma262.ToNumber(year);

  // 5. If t is NaN, set t to +0𝔽; otherwise, set t to LocalTime(t).
  if (Number.isNaN(t)) t = 0;
    else t = __ecma262_LocalTime(t);

  // 6. If month is not present, let m be MonthFromTime(t); otherwise, let m be ? ToNumber(month).
  let m: number;
  if (_argc <= 1) m = __ecma262_MonthFromTime(t);
    else m = ecma262.ToNumber(month);

  // 7. If date is not present, let dt be DateFromTime(t); otherwise, let dt be ? ToNumber(date).
  let dt: number;
  if (_argc <= 2) dt = __ecma262_DateFromTime(t);
    else dt = ecma262.ToNumber(date);

  // 8. Let newDate be MakeDate(MakeDay(y, m, dt), TimeWithinDay(t)).
  const newDate: number = __ecma262_MakeDate(__ecma262_MakeDay(y, m, dt), __ecma262_TimeWithinDay(t));

  // 9. Let u be TimeClip(UTC(newDate)).
  const u: number = __ecma262_TimeClip(__ecma262_UTC(newDate));

  // 10. Set dateObject.[[DateValue]] to u.
  __Porffor_date_write(this, u);

  // 11. Return u.
  return u;
};

// B.2.3.2 Date.prototype.setYear (year)
// https://tc39.es/ecma262/multipage/additional-ecmascript-features-for-web-browsers.html#sec-date.prototype.setyear
export const __Date_prototype_setYear = function (this: any, year: any): i64 | NaN {
  // 1. Let dateObj be the this value.
  // 2. Perform ? RequireInternalSlot(dateObj, [[DateValue]]).
  // 3. Let time be dateObj.[[DateValue]].
  let time: number = __Porffor_date_read(this);

  // 4. Let year be ? ToNumber(year).
  year = ecma262.ToNumber(year);

  // 5. If time is NaN, set time to +0; else set time to LocalTime(time).
  if (Number.isNaN(time)) time = 0;
    else time = __ecma262_LocalTime(time);

  // 6. Let fullYear be MakeFullYear(year).
  const fullYear: number = __ecma262_MakeFullYear(year);

  // 7. Let day be MakeDay(fullYear, MonthFromTime(time), DateFromTime(time)).
  const day: number = __ecma262_MakeDay(fullYear, __ecma262_MonthFromTime(time), __ecma262_DateFromTime(time));

  // 8. Let date be MakeDate(day, TimeWithinDay(time)).
  const date: number = __ecma262_MakeDate(day, __ecma262_TimeWithinDay(time));

  // 9. Let utcTimestamp be TimeClip(UTC(date)).
  const utcTimestamp: number = __ecma262_TimeClip(__ecma262_UTC(date));

  // 10. Set dateObj.[[DateValue]] to utcTimestamp.
  __Porffor_date_write(this, utcTimestamp);

  // 11. Return utcTimestamp.
  return utcTimestamp;
};

// 21.4.4.22 Date.prototype.setHours (hour [, min [, sec [, ms ]]])
// https://tc39.es/ecma262/multipage/numbers-and-dates.html#sec-date.prototype.sethours
export const __Date_prototype_setHours = function (this: any, _argc: i32, hour: any, min: any, sec: any, ms: any): i64 | NaN {
  // 1. Let dateObject be the this value.
  // 2. Perform ? RequireInternalSlot(dateObject, [[DateValue]]).
  // 3. Let t be dateObject.[[DateValue]].
  let t: number = __Porffor_date_read(this);

  // 4. Let h be ? ToNumber(hour).
  const h: number = ecma262.ToNumber(hour);

  // 9. Set t to LocalTime(t).
  t = __ecma262_LocalTime(t);

  // 5. If min is present, let m be ? ToNumber(min).
  let m: number;
  if (_argc > 1) m = ecma262.ToNumber(min);
    // 10. If min is not present, let m be MinFromTime(t).
    else m = __ecma262_MinFromTime(t);

  // 6. If sec is present, let s be ? ToNumber(sec).
  let s: number;
  if (_argc > 2) s = ecma262.ToNumber(sec);
    // 11. If sec is not present, let s be SecFromTime(t).
    else s = __ecma262_SecFromTime(t);

  // 7. If ms is present, let milli be ? ToNumber(ms).
  let milli: number;
  if (_argc > 3) milli = ecma262.ToNumber(ms);
    // 12. If ms is not present, let milli be msFromTime(t).
    else milli = __ecma262_msFromTime(t);

  // 8. If t is NaN, return NaN.
  if (Number.isNaN(t)) return NaN;

  // 13. Let date be MakeDate(Day(t), MakeTime(h, m, s, milli)).
  const date: number = __ecma262_MakeDate(__ecma262_Day(t), __ecma262_MakeTime(h, m, s, milli));

  // 14. Let u be TimeClip(UTC(date)).
  const u: number = __ecma262_TimeClip(__ecma262_UTC(date));

  // 15. Set dateObject.[[DateValue]] to u.
  __Porffor_date_write(this, u);

  // 16. Return u.
  return u;
};

// 21.4.4.23 Date.prototype.setMilliseconds (ms)
// https://tc39.es/ecma262/multipage/numbers-and-dates.html#sec-date.prototype.setmilliseconds
export const __Date_prototype_setMilliseconds = function (this: any, ms: any): i64 | NaN {
  // 1. Let dateObject be the this value.
  // 2. Perform ? RequireInternalSlot(dateObject, [[DateValue]]).
  // 3. Let t be dateObject.[[DateValue]].
  let t: number = __Porffor_date_read(this);

  // ignore old-style spec setting arg instead of having let
  // 4. Set ms to ? ToNumber(ms).
  const milli: number = ecma262.ToNumber(ms);

  // 5. If t is NaN, return NaN.
  if (Number.isNaN(t)) return NaN;

  // 6. Set t to LocalTime(t).
  t = __ecma262_LocalTime(t);

  // 7. Let time be MakeTime(HourFromTime(t), MinFromTime(t), SecFromTime(t), ms).
  const time: number = __ecma262_MakeTime(__ecma262_HourFromTime(t), __ecma262_MinFromTime(t), __ecma262_SecFromTime(t), milli);

  // 8. Let u be TimeClip(UTC(MakeDate(Day(t), time))).
  const u: number = __ecma262_TimeClip(__ecma262_UTC(__ecma262_MakeDate(__ecma262_Day(t), time)));

  // 9. Set dateObject.[[DateValue]] to u.
  __Porffor_date_write(this, u);

  // 10. Return u.
  return u;
};

// 21.4.4.24 Date.prototype.setMinutes (min [, sec [, ms ]])
// https://tc39.es/ecma262/multipage/numbers-and-dates.html#sec-date.prototype.setminutes
export const __Date_prototype_setMinutes = function (this: any, _argc: i32, min: any, sec: any, ms: any): i64 | NaN {
  // 1. Let dateObject be the this value.
  // 2. Perform ? RequireInternalSlot(dateObject, [[DateValue]]).
  // 3. Let t be dateObject.[[DateValue]].
  let t: number = __Porffor_date_read(this);

  // 4. Let m be ? ToNumber(min).
  const m: number = ecma262.ToNumber(min);

  // 8. Set t to LocalTime(t).
  t = __ecma262_LocalTime(t);

  // 5. If sec is present, let s be ? ToNumber(sec).
  let s: number;
  if (_argc > 1) s = ecma262.ToNumber(sec);
    // 9. If sec is not present, let s be SecFromTime(t).
    else s = __ecma262_SecFromTime(t);

  // 6. If ms is present, let milli be ? ToNumber(ms).
  let milli: number;
  if (_argc > 2) milli = ecma262.ToNumber(ms);
    // 10. If ms is not present, let milli be msFromTime(t).
    else milli = __ecma262_msFromTime(t);

  // 7. If t is NaN, return NaN.
  if (Number.isNaN(t)) return NaN;

  // 11. Let date be MakeDate(Day(t), MakeTime(HourFromTime(t), m, s, milli)).
  const date: number = __ecma262_MakeDate(__ecma262_Day(t), __ecma262_MakeTime(__ecma262_HourFromTime(t), m, s, milli));

  // 12. Let u be TimeClip(UTC(date)).
  const u: number = __ecma262_TimeClip(__ecma262_UTC(date));

  // 13. Set dateObject.[[DateValue]] to u.
  __Porffor_date_write(this, u);

  // 14. Return u.
  return u;
};

// 21.4.4.25 Date.prototype.setMonth (month [, date ])
// https://tc39.es/ecma262/multipage/numbers-and-dates.html#sec-date.prototype.setmonth
export const __Date_prototype_setMonth = function (this: any, _argc: i32, month: any, date: any): i64 | NaN {
  // 1. Let dateObject be the this value.
  // 2. Perform ? RequireInternalSlot(dateObject, [[DateValue]]).
  // 3. Let t be dateObject.[[DateValue]].
  let t: number = __Porffor_date_read(this);

  // 4. Let m be ? ToNumber(month).
  const m: number = ecma262.ToNumber(month);

  // 7. Set t to LocalTime(t).
  t = __ecma262_LocalTime(t);

  // 5. If date is present, let dt be ? ToNumber(date).
  let dt: number;
  if (_argc > 1) dt = ecma262.ToNumber(date);
  // 8. If date is not present, let dt be DateFromTime(t).
    else dt = __ecma262_DateFromTime(t);

  // 6. If t is NaN, return NaN.
  if (Number.isNaN(t)) return NaN;

  // 9. Let newDate be MakeDate(MakeDay(YearFromTime(t), m, dt), TimeWithinDay(t)).
  const newDate: number = __ecma262_MakeDate(__ecma262_MakeDay(__ecma262_YearFromTime(t), m, dt), __ecma262_TimeWithinDay(t));

  // 10. Let u be TimeClip(UTC(newDate)).
  const u: number = __ecma262_TimeClip(__ecma262_UTC(newDate));

  // 11. Set dateObject.[[DateValue]] to u.
  __Porffor_date_write(this, u);

  // 12. Return u.
  return u;
};

// 21.4.4.26 Date.prototype.setSeconds (sec [, ms ])
// https://tc39.es/ecma262/multipage/numbers-and-dates.html#sec-date.prototype.setseconds
export const __Date_prototype_setSeconds = function (this: any, _argc: i32, sec: any, ms: any): i64 | NaN {
  // 1. Let dateObject be the this value.
  // 2. Perform ? RequireInternalSlot(dateObject, [[DateValue]]).
  // 3. Let t be dateObject.[[DateValue]].
  let t: number = __Porffor_date_read(this);

  // 4. Let s be ? ToNumber(sec).
  const s: number = ecma262.ToNumber(sec);

  // 7. Set t to LocalTime(t).
  t = __ecma262_LocalTime(t);

  // 5. If ms is present, let milli be ? ToNumber(ms).
  let milli: number;
  if (_argc > 1) milli = ecma262.ToNumber(ms);
    // 8. If ms is not present, let milli be msFromTime(t).
    else milli = __ecma262_msFromTime(t);

  // 6. If t is NaN, return NaN.
  if (Number.isNaN(t)) return NaN;

  // 9. Let date be MakeDate(Day(t), MakeTime(HourFromTime(t), MinFromTime(t), s, milli)).
  const date: number = __ecma262_MakeDate(__ecma262_Day(t), __ecma262_MakeTime(__ecma262_HourFromTime(t), __ecma262_MinFromTime(t), s, milli));

  // 10. Let u be TimeClip(UTC(date)).
  const u: number = __ecma262_TimeClip(__ecma262_UTC(date));

  // 11. Set dateObject.[[DateValue]] to u.
  __Porffor_date_write(this, u);

  // 12. Return u.
  return u;
};


// 21.4.4.27 Date.prototype.setTime (time)
// https://tc39.es/ecma262/multipage/numbers-and-dates.html#sec-date.prototype.settime
export const __Date_prototype_setTime = function (this: any, time: any): i64 | NaN {
  // 1. Let dateObject be the this value.
  // 2. Perform ? RequireInternalSlot(dateObject, [[DateValue]]).
  // extra check here to check ensure this type before coerce as only function where coerce is done before any true read
  if (Porffor.type(this) != Porffor.TYPES.date) throw TypeError('Date prototype methods require this to be a Date object');

  // 3. Let t be ? ToNumber(time).
  const t: number = ecma262.ToNumber(time);

  // 4. Let v be TimeClip(t).
  const v: number = __ecma262_TimeClip(t);

  // 5. Set dateObject.[[DateValue]] to v
  __Porffor_date_write(this, v);

  // 6. Return v.
  return v;
};

// 21.4.4.28 Date.prototype.setUTCDate (date)
// https://tc39.es/ecma262/multipage/numbers-and-dates.html#sec-date.prototype.setutcdate
export const __Date_prototype_setUTCDate = function (this: any, date: any): i64 | NaN {
  // 1. Let dateObject be the this value.
  // 2. Perform ? RequireInternalSlot(dateObject, [[DateValue]]).
  // 3. Let t be dateObject.[[DateValue]].
  const t: number = __Porffor_date_read(this);

  // 4. Let dt be ? ToNumber(date).
  const dt: number = ecma262.ToNumber(date);

  // 5. If t is NaN, return NaN.
  if (Number.isNaN(t)) return NaN;

  // 6. Let newDate be MakeDate(MakeDay(YearFromTime(t), MonthFromTime(t), dt), TimeWithinDay(t)).
  const newDate: number = __ecma262_MakeDate(__ecma262_MakeDay(__ecma262_YearFromTime(t), __ecma262_MonthFromTime(t), dt), __ecma262_TimeWithinDay(t));

  // 7. Let v be TimeClip(newDate).
  const v: number = __ecma262_TimeClip(newDate);

  // 8. Set dateObject.[[DateValue]] to v.
  __Porffor_date_write(this, v);

  // 9. Return v.
  return v;
};

// 21.4.4.29 Date.prototype.setUTCFullYear (year [, month [, date ]])
// https://tc39.es/ecma262/multipage/numbers-and-dates.html#sec-date.prototype.setutcfullyear
export const __Date_prototype_setUTCFullYear = function (this: any, _argc: i32, year: any, month: any, date: any): i64 | NaN {
  // 1. Let dateObject be the this value.
  // 2. Perform ? RequireInternalSlot(dateObject, [[DateValue]]).
  // 3. Let t be dateObject.[[DateValue]].
  let t: number = __Porffor_date_read(this);

  // 4. If t is NaN, set t to +0𝔽.
  if (Number.isNaN(t)) t = 0;

  // 5. Let y be ? ToNumber(year).
  const y: number = ecma262.ToNumber(year);

  // 6. If month is not present, let m be MonthFromTime(t); otherwise, let m be ? ToNumber(month).
  let m: number;
  if (_argc <= 1) m = __ecma262_MonthFromTime(t);
    else m = ecma262.ToNumber(month);

  // 7. If date is not present, let dt be DateFromTime(t); otherwise, let dt be ? ToNumber(date).
  let dt: number;
  if (_argc <= 2) dt = __ecma262_DateFromTime(t);
    else dt = ecma262.ToNumber(date);

  // 8. Let newDate be MakeDate(MakeDay(y, m, dt), TimeWithinDay(t)).
  const newDate: number = __ecma262_MakeDate(__ecma262_MakeDay(y, m, dt), __ecma262_TimeWithinDay(t));

  // 9. Let v be TimeClip(newDate).
  const v: number = __ecma262_TimeClip(newDate);

  // 10. Set dateObject.[[DateValue]] to v.
  __Porffor_date_write(this, v);

  // 11. Return v.
  return v;
};

// 21.4.4.30 Date.prototype.setUTCHours (hour [, min [, sec [, ms ]]])
// https://tc39.es/ecma262/multipage/numbers-and-dates.html#sec-date.prototype.setutchours
export const __Date_prototype_setUTCHours = function (this: any, _argc: i32, hour: any, min: any, sec: any, ms: any): i64 | NaN {
  // 1. Let dateObject be the this value.
  // 2. Perform ? RequireInternalSlot(dateObject, [[DateValue]]).
  // 3. Let t be dateObject.[[DateValue]].
  let t: number = __Porffor_date_read(this);

  // 4. Let h be ? ToNumber(hour).
  const h: number = ecma262.ToNumber(hour);

  // 5. If min is present, let m be ? ToNumber(min).
  let m: number;
  if (_argc > 1) m = ecma262.ToNumber(min);
    // 9. If min is not present, let m be MinFromTime(t).
    else m = __ecma262_MinFromTime(t);

  // 6. If sec is present, let s be ? ToNumber(sec).
  let s: number;
  if (_argc > 2) s = ecma262.ToNumber(sec);
    // 10. If sec is not present, let s be SecFromTime(t).
    else s = __ecma262_SecFromTime(t);

  // 7. If ms is present, let milli be ? ToNumber(ms).
  let milli: number;
  if (_argc > 3) milli = ecma262.ToNumber(ms);
    // 11. If ms is not present, let milli be msFromTime(t).
    else milli = __ecma262_msFromTime(t);

  // 8. If t is NaN, return NaN.
  if (Number.isNaN(t)) return NaN;

  // 12. Let date be MakeDate(Day(t), MakeTime(h, m, s, milli)).
  const date: number = __ecma262_MakeDate(__ecma262_Day(t), __ecma262_MakeTime(h, m, s, milli));

  // 13. Let v be TimeClip(date).
  const v: number = __ecma262_TimeClip(date);

  // 14. Set dateObject.[[DateValue]] to v.
  __Porffor_date_write(this, v);

  // 15. Return v.
  return v;
};

// 21.4.4.31 Date.prototype.setUTCMilliseconds (ms)
// https://tc39.es/ecma262/multipage/numbers-and-dates.html#sec-date.prototype.setutcmilliseconds
export const __Date_prototype_setUTCMilliseconds = function (this: any, ms: any): i64 | NaN {
  // 1. Let dateObject be the this value.
  // 2. Perform ? RequireInternalSlot(dateObject, [[DateValue]]).
  // 3. Let t be dateObject.[[DateValue]].
  let t: number = __Porffor_date_read(this);

  // ignore old-style spec setting arg instead of having let
  // 4. Set ms to ? ToNumber(ms).
  const milli: number = ecma262.ToNumber(ms);

  // 5. If t is NaN, return NaN.
  if (Number.isNaN(t)) return NaN;

  // 6. Let time be MakeTime(HourFromTime(t), MinFromTime(t), SecFromTime(t), ms).
  const time: number = __ecma262_MakeTime(__ecma262_HourFromTime(t), __ecma262_MinFromTime(t), __ecma262_SecFromTime(t), milli);

  // 7. Let v be TimeClip(MakeDate(Day(t), time)).
  const v: number = __ecma262_TimeClip(__ecma262_MakeDate(__ecma262_Day(t), time));

  // 8. Set dateObject.[[DateValue]] to v.
  __Porffor_date_write(this, v);

  // 10. Return v.
  return v;
};

// 21.4.4.32 Date.prototype.setUTCMinutes (min [, sec [, ms ]])
// https://tc39.es/ecma262/multipage/numbers-and-dates.html#sec-date.prototype.setutcminutes
export const __Date_prototype_setUTCMinutes = function (this: any, _argc: i32, min: any, sec: any, ms: any): i64 | NaN {
  // 1. Let dateObject be the this value.
  // 2. Perform ? RequireInternalSlot(dateObject, [[DateValue]]).
  // 3. Let t be dateObject.[[DateValue]].
  let t: number = __Porffor_date_read(this);

  // 4. Let m be ? ToNumber(min).
  const m: number = ecma262.ToNumber(min);

  // 5. If sec is present, let s be ? ToNumber(sec).
  let s: number;
  if (_argc > 1) s = ecma262.ToNumber(sec);
    // 8. If sec is not present, let s be SecFromTime(t).
    else s = __ecma262_SecFromTime(t);

  // 6. If ms is present, let milli be ? ToNumber(ms).
  let milli: number;
  if (_argc > 2) milli = ecma262.ToNumber(ms);
    // 9. If ms is not present, let milli be msFromTime(t).
    else milli = __ecma262_msFromTime(t);

  // 7. If t is NaN, return NaN.
  if (Number.isNaN(t)) return NaN;

  // 10. Let date be MakeDate(Day(t), MakeTime(HourFromTime(t), m, s, milli)).
  const date: number = __ecma262_MakeDate(__ecma262_Day(t), __ecma262_MakeTime(__ecma262_HourFromTime(t), m, s, milli));

  // 11. Let v be TimeClip(date).
  const v: number = __ecma262_TimeClip(date);

  // 12. Set dateObject.[[DateValue]] to v.
  __Porffor_date_write(this, v);

  // 13. Return v.
  return v;
};

// 21.4.4.33 Date.prototype.setUTCMonth (month [, date ])
// https://tc39.es/ecma262/multipage/numbers-and-dates.html#sec-date.prototype.setutcmonth
export const __Date_prototype_setUTCMonth = function (this: any, _argc: i32, month: any, date: any): i64 | NaN {
  // 1. Let dateObject be the this value.
  // 2. Perform ? RequireInternalSlot(dateObject, [[DateValue]]).
  // 3. Let t be dateObject.[[DateValue]].
  let t: number = __Porffor_date_read(this);

  // 4. Let m be ? ToNumber(month).
  const m: number = ecma262.ToNumber(month);

  // 5. If date is present, let dt be ? ToNumber(date).
  let dt: number;
  if (_argc > 1) dt = ecma262.ToNumber(date);
  // 7. If date is not present, let dt be DateFromTime(t).
    else dt = __ecma262_DateFromTime(t);

  // 6. If t is NaN, return NaN.
  if (Number.isNaN(t)) return NaN;

  // 8. Let newDate be MakeDate(MakeDay(YearFromTime(t), m, dt), TimeWithinDay(t)).
  const newDate: number = __ecma262_MakeDate(__ecma262_MakeDay(__ecma262_YearFromTime(t), m, dt), __ecma262_TimeWithinDay(t));

  // 9. Let v be TimeClip(newDate).
  const v: number = __ecma262_TimeClip(newDate);

  // 10. Set dateObject.[[DateValue]] to v.
  __Porffor_date_write(this, v);

  // 11. Return v.
  return v;
};

// 21.4.4.34 Date.prototype.setUTCSeconds (sec [, ms ])
// https://tc39.es/ecma262/multipage/numbers-and-dates.html#sec-date.prototype.setutcseconds
export const __Date_prototype_setUTCSeconds = function (this: any, _argc: i32, sec: any, ms: any): i64 | NaN {
  // 1. Let dateObject be the this value.
  // 2. Perform ? RequireInternalSlot(dateObject, [[DateValue]]).
  // 3. Let t be dateObject.[[DateValue]].
  let t: number = __Porffor_date_read(this);

  // 4. Let s be ? ToNumber(sec).
  const s: number = ecma262.ToNumber(sec);

  // 5. If ms is present, let milli be ? ToNumber(ms).
  let milli: number;
  if (_argc > 1) milli = ecma262.ToNumber(ms);

  // 6. If t is NaN, return NaN.
  if (Number.isNaN(t)) return NaN;

  // 7. If ms is not present, let milli be msFromTime(t).
  if (_argc <= 1) milli = __ecma262_msFromTime(t);

  // 8. Let date be MakeDate(Day(t), MakeTime(HourFromTime(t), MinFromTime(t), s, milli)).
  const date: number = __ecma262_MakeDate(__ecma262_Day(t), __ecma262_MakeTime(__ecma262_HourFromTime(t), __ecma262_MinFromTime(t), s, milli));

  // 9. Let v be TimeClip(date).
  const v: number = __ecma262_TimeClip(date);

  // 10. Set dateObject.[[DateValue]] to v.
  __Porffor_date_write(this, v);

  // 11. Return v.
  return v;
};


// 21.4.1.32 Date Time String Format
// https://tc39.es/ecma262/multipage/numbers-and-dates.html#sec-date-time-string-format
// The format is as follows: YYYY-MM-DDTHH:mm:ss.sssZ
// YYYY 	is the year in the proleptic Gregorian calendar as four decimal digits from 0000 to 9999, or as an expanded year of "+" or "-" followed by six decimal digits.
// - 	"-" (hyphen) appears literally twice in the string.
// MM 	is the month of the year as two decimal digits from 01 (January) to 12 (December).
// DD 	is the day of the month as two decimal digits from 01 to 31.
// T 	"T" appears literally in the string, to indicate the beginning of the time element.
// HH 	is the number of complete hours that have passed since midnight as two decimal digits from 00 to 24.
// : 	":" (colon) appears literally twice in the string.
// mm 	is the number of complete minutes since the start of the hour as two decimal digits from 00 to 59.
// ss 	is the number of complete seconds since the start of the minute as two decimal digits from 00 to 59.
// . 	"." (dot) appears literally in the string.
// sss 	is the number of complete milliseconds since the start of the second as three decimal digits.
// Z 	is the UTC offset representation specified as "Z" (for UTC with no offset) or as either "+" or "-" followed by a time expression HH:mm (a subset of the time zone offset string format for indicating local time ahead of or behind UTC, respectively)

// fast appending string
export const __Porffor_bytestring_appendStr = (str: bytestring, appendage: bytestring): i32 => {
  const strLen: i32 = str.length;
  const appendageLen: i32 = appendage.length;
  let strPtr: i32 = Porffor.IR.ptr(str) + strLen;
  let appendagePtr: i32 = Porffor.IR.ptr(appendage);
  let endPtr: i32 = appendagePtr + appendageLen;

  while (appendagePtr < endPtr) {
    Porffor.IR.storeU8(strPtr++, 4, Porffor.IR.loadU8(appendagePtr++, 4));
  }

  str.length = strLen + appendageLen;
  return 1;
};

// fast appending single character
export const __Porffor_bytestring_appendChar = (str: bytestring, char: i32): i32 => {
  const len: i32 = str.length;
  Porffor.IR.storeU8(Porffor.IR.ptr(str) + len, 4, char);
  str.length = len + 1;
  return 1;
};

export const __Porffor_bytestring_append2Char = (str: bytestring, char1: i32, char2: i32): i32 => {
  const len: i32 = str.length;
  Porffor.IR.storeU8(Porffor.IR.ptr(str) + len, 4, char1);
  Porffor.IR.storeU8(Porffor.IR.ptr(str) + len + 1, 4, char2);
  str.length = len + 2;
  return 1;
};

// Date Time String Format in utc
export const __Porffor_date_iso = (t: f64): bytestring => {
  let out: bytestring = '';
  Porffor.c`${out} = porf_date_iso_text(${t});`;
  return out;
};

// 21.4.4.36 Date.prototype.toISOString ()
// https://tc39.es/ecma262/multipage/numbers-and-dates.html#sec-date.prototype.toisostring
export const __Date_prototype_toISOString = function (this: any): bytestring {
  // 1. Let dateObject be the this value.
  // 2. Perform ? RequireInternalSlot(dateObject, [[DateValue]]).
  // 3. Let tv be dateObject.[[DateValue]].
  const tv: number = __Porffor_date_read(this);

  // 4. If tv is NaN, throw a RangeError exception.
  if (Number.isNaN(tv)) {
    throw new RangeError('Invalid time value');
  }

  // 5. Assert: tv is an integral Number.

  // 6. If tv corresponds with a year that cannot be represented in the Date Time String Format, throw a RangeError exception.
  // todo

  // 7. Return a String representation of tv in the Date Time String Format on the UTC time scale, including all format elements and the UTC offset representation "Z".
  return __Porffor_date_iso(tv);
};

// 21.4.4.37 Date.prototype.toJSON (key)
// https://tc39.es/ecma262/multipage/numbers-and-dates.html#sec-date.prototype.tojson
export const __Date_prototype_toJSON = function (this: any): this extends Date ? string | bytestring | null : any {
  // 1. Let O be ? ToObject(this value).
  const O: any = ecma262.ToObject(this);

  // 2. Let tv be ? ToPrimitive(O, number).
  const tv: any = ecma262.ToPrimitive_Number(O);

  // 3. If tv is a Number and tv is not finite, return null.
  if (Porffor.type(tv) == Porffor.TYPES.number && !Number.isFinite(tv)) return null;

  // 4. Return ? Invoke(O, "toISOString").
  const toISOString: any = __Porffor_object_get(O, 'toISOString');
  return toISOString.call(O);
};


// 21.4.4.41.4 ToDateString (tv)
// https://tc39.es/ecma262/multipage/numbers-and-dates.html#sec-todatestring
// parts: 1 DateString, 2 TimeString and TimeZoneString, 3 all of them
export const __Porffor_date_text = (tv: f64, parts: i32): bytestring => {
  // 1. If tv is NaN, return "Invalid Date".
  if (tv != tv) return 'Invalid Date';

  // 2. Let t be LocalTime(tv).
  // 3. Return the string-concatenation of DateString(t), the code unit 0x0020 (SPACE), TimeString(t), and TimeZoneString(tv).
  let out: bytestring = '';
  Porffor.c`${out} = porf_date_text(${tv}, ${parts});`;
  return out;
};

// 21.4.4.41 Date.prototype.toString ()
// https://tc39.es/ecma262/multipage/numbers-and-dates.html#sec-date.prototype.tostring
export const __Date_prototype_toString = function (this: any): bytestring {
  // 1. Let dateObject be the this value.
  // 2. Perform ? RequireInternalSlot(dateObject, [[DateValue]]).
  // 3. Let tv be dateObject.[[DateValue]].
  const tv: number = __Porffor_date_read(this);

  // 4. Return ToDateString(tv).
  return __Porffor_date_text(tv, 3);
};

// 21.4.4.42 Date.prototype.toTimeString ()
// https://tc39.es/ecma262/multipage/numbers-and-dates.html#sec-date.prototype.totimestring
export const __Date_prototype_toTimeString = function (this: any): bytestring {
  // 1. Let dateObject be the this value.
  // 2. Perform ? RequireInternalSlot(dateObject, [[DateValue]]).
  // 3. Let tv be dateObject.[[DateValue]].
  const tv: number = __Porffor_date_read(this);

  // 4. If tv is NaN, return "Invalid Date".
  // 5. Let t be LocalTime(tv).
  // 6. Return the string-concatenation of TimeString(t) and TimeZoneString(tv).
  return __Porffor_date_text(tv, 2);
};


// 21.4.4.35 Date.prototype.toDateString ()
// https://tc39.es/ecma262/multipage/numbers-and-dates.html#sec-date.prototype.todatestring
export const __Date_prototype_toDateString = function (this: any): bytestring {
  // 1. Let dateObject be the this value.
  // 2. Perform ? RequireInternalSlot(dateObject, [[DateValue]]).
  // 3. Let tv be dateObject.[[DateValue]].
  const tv: number = __Porffor_date_read(this);

  // 4. If tv is NaN, return "Invalid Date".
  // 5. Let t be LocalTime(tv).
  // 6. Return DateString(t).
  return __Porffor_date_text(tv, 1);
};

// 21.4.4.43 Date.prototype.toUTCString ()
// https://tc39.es/ecma262/multipage/numbers-and-dates.html#sec-date.prototype.toutcstring
export const __Date_prototype_toUTCString = function (this: any): bytestring {
  // 1. Let dateObject be the this value.
  // 2. Perform ? RequireInternalSlot(dateObject, [[DateValue]]).
  // 3. Let tv be dateObject.[[DateValue]].
  const tv: number = __Porffor_date_read(this);

  // 4. If tv is NaN, return "Invalid Date".
  if (Number.isNaN(tv)) return 'Invalid Date';

  // 5. Let weekday be the Name of the entry in Table 62 with the Number WeekDay(tv).
  // 6. Let month be the Name of the entry in Table 63 with the Number MonthFromTime(tv).
  // 7. Let day be ToZeroPaddedDecimalString(ℝ(DateFromTime(tv)), 2).
  // 8. Let yv be YearFromTime(tv).
  // 9. If yv is +0𝔽 or yv > +0𝔽, let yearSign be the empty String; otherwise, let yearSign be "-".
  // 10. Let paddedYear be ToZeroPaddedDecimalString(abs(ℝ(yv)), 4).
  // 11. Return the string-concatenation of weekday, ",", the code unit 0x0020 (SPACE),
  // day, the code unit 0x0020 (SPACE), month, the code unit 0x0020 (SPACE),
  // yearSign, paddedYear, the code unit 0x0020 (SPACE), and TimeString(tv).
  let out: bytestring = '';
  Porffor.c`${out} = porf_date_utc_text(${tv});`;
  return out;
};

// B.2.3.3 Date.prototype.toGMTString ()
export const __Date_prototype_toGMTString = function (this: any): bytestring {
  return Porffor.callThis(__Date_prototype_toUTCString, this);
};

// 21.4.4.38 Date.prototype.toLocaleDateString ([ reserved1 [, reserved2 ]])
// https://tc39.es/ecma262/multipage/numbers-and-dates.html#sec-date.prototype.tolocaledatestring
export const __Date_prototype_toLocaleDateString = function (this: any): bytestring {
  return Porffor.callThis(__Date_prototype_toDateString, this);
};

// 21.4.4.39 Date.prototype.toLocaleString ([ reserved1 [, reserved2 ]])
// https://tc39.es/ecma262/multipage/numbers-and-dates.html#sec-date.prototype.tolocalestring
export const __Date_prototype_toLocaleString = function (this: any): bytestring {
  return Porffor.callThis(__Date_prototype_toString, this);
};

// 21.4.4.40 Date.prototype.toLocaleTimeString ([ reserved1 [, reserved2 ]])
// https://tc39.es/ecma262/multipage/numbers-and-dates.html#sec-date.prototype.tolocaletimestring
export const __Date_prototype_toLocaleTimeString = function (this: any): bytestring {
  return Porffor.callThis(__Date_prototype_toTimeString, this);
};

// 21.4.4.44 Date.prototype.valueOf ()
// https://tc39.es/ecma262/#sec-date.prototype.valueof
export const __Date_prototype_valueOf = function (this: any): i64 | NaN {
  // 1. Let dateObject be the this value.
  // 2. Perform ? RequireInternalSlot(dateObject, [[DateValue]]).
  // 3. Return dateObject.[[DateValue]].
  return __Porffor_date_read(this);
};

// 21.4.4.45 Date.prototype [ %Symbol.toPrimitive% ] (hint)
// https://tc39.es/ecma262/#sec-date.prototype-%symbol.toprimitive%
export const __Date_prototype_Symbol_toPrimitive = function (this: any, hint: any): undefined | null | boolean | number | bigint | symbol | string | bytestring {
  if (!Porffor.object.isObject(this)) throw new TypeError('Date.prototype[Symbol.toPrimitive] called on non-object');
  if (Porffor.fastOr(hint === 'string', hint === 'default')) return __ecma262_OrdinaryToPrimitive(this, 'string');
  if (hint === 'number') return __ecma262_OrdinaryToPrimitive(this, 'number');
  throw new TypeError('Invalid hint');
};

// 21.4.2.1 Date (...values)
// https://tc39.es/ecma262/multipage/numbers-and-dates.html#sec-date
export const Date = function (_argc: i32, year: any, month: any, date: any, hours: any, minutes: any, seconds: any, ms: any): bytestring | Date {
  // 1. If NewTarget is undefined, then
  if (!new.target) {
    // a. Let now be the time value (UTC) identifying the current time.
    // b. Return ToDateString(now).
    return __Porffor_date_text(__Date_now(), 3);
  }

  // 2. Let numberOfArgs be the number of elements in values.
  let dv: number = 0;

  // 3. If numberOfArgs = 0, then
  if (_argc == 0) {
    // a. Let dv be the time value (UTC) identifying the current time.
    dv = __Date_now();
  } else if (_argc == 1) {
    // 4. Else if numberOfArgs = 1, then
    // a. Let value be values[0].
    const value: any = year;
    let tv: number = 0;

    // b. If value is an Object and value has a [[DateValue]] internal slot, then
    if (Porffor.type(value) == Porffor.TYPES.date) {
      // i. Let tv be value.[[DateValue]].
      tv = __Porffor_date_read(value);
    } else if (Porffor.type(value) == Porffor.TYPES.number) tv = value;
    else {
      // c. Else,
      // i. Let v be ? ToPrimitive(value).
      const v: any = ecma262.ToPrimitive(value, 'default');

      // ii. If v is a String, then
      if ((Porffor.type(v) | 0b10000000) == Porffor.TYPES.bytestring) {
        // 1. Assert: The next step never returns an abrupt completion because v is a String.

        // 2. Let tv be the result of parsing v as a date, in exactly the same manner as for the parse method (21.4.3.2).
        tv = __Date_parse(v);
      } else {
        // iii. Else,
        // 1. Let tv be ? ToNumber(v).
        tv = ecma262.ToNumber(v);
      }
    }

    // d. Let dv be TimeClip(tv).
    dv = __ecma262_TimeClip(tv);
  } else {
    // 5. Else,
    // a. Assert: numberOfArgs ≥ 2.

    // b. Let y be ? ToNumber(values[0]).
    const y: number = ecma262.ToNumber(year);

    // c. Let m be ? ToNumber(values[1]).
    const m: number = ecma262.ToNumber(month);

    // d. If numberOfArgs > 2, let dt be ? ToNumber(values[2]); else let dt be 1𝔽.
    let dt: number = 1;
    if (_argc > 2) dt = ecma262.ToNumber(date);

    // e. If numberOfArgs > 3, let h be ? ToNumber(values[3]); else let h be +0𝔽.
    let h: number = 0;
    if (_argc > 3) h = ecma262.ToNumber(hours);

    // f. If numberOfArgs > 4, let min be ? ToNumber(values[4]); else let min be +0𝔽.
    let min: number = 0;
    if (_argc > 4) min = ecma262.ToNumber(minutes);

    // g. If numberOfArgs > 5, let s be ? ToNumber(values[5]); else let s be +0𝔽.
    let s: number = 0;
    if (_argc > 5) s = ecma262.ToNumber(seconds);

    // h. If numberOfArgs > 6, let milli be ? ToNumber(values[6]); else let milli be +0𝔽.
    let milli: number = 0;
    if (_argc > 6) milli = ecma262.ToNumber(ms);

    // i. Let yr be MakeFullYear(y).
    const yr: number = __ecma262_MakeFullYear(y);

    // j. Let finalDate be MakeDate(MakeDay(yr, m, dt), MakeTime(h, min, s, milli)).
    const finalDate: number = __ecma262_MakeDate(__ecma262_MakeDay(yr, m, dt), __ecma262_MakeTime(h, min, s, milli));

    // k. Let dv be TimeClip(UTC(finalDate)).
    dv = __ecma262_TimeClip(__ecma262_UTC(finalDate));
  }

  // 6. Let O be ? OrdinaryCreateFromConstructor(NewTarget, "%Date.prototype%", « [[DateValue]] »).
  const O: Date = Porffor.malloc(8);

  // 7. Set O.[[DateValue]] to dv.
  __Porffor_date_write(O, dv);

  // 8. Return O.
  return O;
};
