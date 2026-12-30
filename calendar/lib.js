// Time zones, statuses and timetable reading. No page code in here.
(function (root) {
  'use strict';
  const MIN = 60000, HOUR = 60 * MIN;
  const HK_HOLIDAYS = {
    '2026-01-01': "New Year's Day", '2026-02-17': "Lunar New Year's Day", '2026-02-18': 'Second day of Lunar New Year',
    '2026-02-19': 'Third day of Lunar New Year', '2026-04-03': 'Good Friday', '2026-04-04': 'Day after Good Friday',
    '2026-04-06': 'Day after Ching Ming', '2026-04-07': 'Day after Easter Monday', '2026-05-01': 'Labour Day',
    '2026-05-25': 'Day after Buddha’s Birthday', '2026-06-19': 'Tuen Ng Festival', '2026-07-01': 'HKSAR Establishment Day',
    '2026-09-26': 'Day after Mid-Autumn Festival', '2026-10-01': 'National Day', '2026-10-19': 'Day after Chung Yeung',
    '2026-12-25': 'Christmas Day', '2026-12-26': 'First weekday after Christmas',
    '2027-01-01': "New Year's Day", '2027-02-06': "Lunar New Year's Day", '2027-02-08': 'Third day of Lunar New Year',
    '2027-02-09': 'Fourth day of Lunar New Year', '2027-03-26': 'Good Friday', '2027-03-27': 'Day after Good Friday',
    '2027-03-29': 'Easter Monday', '2027-04-05': 'Ching Ming Festival', '2027-05-01': 'Labour Day',
    '2027-05-13': "Buddha's Birthday", '2027-06-09': 'Tuen Ng Festival', '2027-07-01': 'HKSAR Establishment Day',
    '2027-09-16': 'Day after Mid-Autumn Festival', '2027-10-01': 'National Day', '2027-10-08': 'Chung Yeung Festival',
    '2027-12-25': 'Christmas Day', '2027-12-27': 'First weekday after Christmas'
  };
  const HOLIDAYS_UNTIL = '2027-12-31';
  const p2 = n => String(n).padStart(2, '0');

  const fmts = {};
  function wall(ts, tz) {
    const f = fmts[tz] || (fmts[tz] = new Intl.DateTimeFormat('en-GB', { timeZone: tz, hourCycle: 'h23',
      year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' }));
    const o = {};
    for (const x of f.formatToParts(ts)) o[x.type] = x.value;
    return { date: `${o.year}-${o.month}-${o.day}`, time: `${o.hour}:${o.minute}`, h: +o.hour, m: +o.minute,
      utc: Date.UTC(+o.year, +o.month - 1, +o.day, +o.hour, +o.minute, +o.second) };
  }
  // Local clock time to a timestamp, right through summer-time changes.
  function toTs(date, time, tz) {
    const [y, m, d] = date.split('-').map(Number), [h, mi] = time.split(':').map(Number);
    const want = Date.UTC(y, m - 1, d, h, mi);
    let t = want;
    for (let i = 0; i < 3; i++) t += want - wall(t, tz).utc;
    return t;
  }
  function addDays(date, n) {
    const [y, m, d] = date.split('-').map(Number);
    return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
  }
  const dow = date => { const [y, m, d] = date.split('-').map(Number); return new Date(Date.UTC(y, m - 1, d)).getUTCDay(); };
  const monthLen = ym => { const [y, m] = ym.split('-').map(Number); return new Date(Date.UTC(y, m, 0)).getUTCDate(); };
  const addMonths = (ym, n) => { const [y, m] = ym.split('-').map(Number); return new Date(Date.UTC(y, m - 1 + n, 1)).toISOString().slice(0, 7); };
  const daysBetween = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5);

  // Occurrences of one saved event that touch [from, to).
  function occurrences(ev, from, to) {
    const out = [], span = daysBetween(ev.date, ev.endDate || ev.date), week = ev.repeat === 'weekly';
    const make = date => {
      const last = addDays(date, span);
      const start = toTs(date, ev.allday ? '00:00' : ev.start, ev.tz);
      let end = ev.allday ? toTs(addDays(last, 1), '00:00', ev.tz) : toTs(last, ev.end, ev.tz);
      if (end <= start) end = toTs(addDays(last, 1), ev.end, ev.tz);
      if (end > from && start < to) out.push({ start, end, date, last, ev });
    };
    if (!week) { make(ev.date); return out; }
    const first = wall(from, ev.tz).date, stop = wall(to, ev.tz).date;
    let k = Math.max(0, Math.floor((daysBetween(ev.date, first) - span - 1) / 7));
    for (let d = addDays(ev.date, 7 * k); d <= stop && (!ev.until || d <= ev.until); d = addDays(d, 7)) make(d);
    return out;
  }
  const isFor = (ev, who) => ev.who === 'ab' || ev.who === who;

  function shiftOn(data, who, date) {
    const m = data.months[who + '_' + date.slice(0, 7)];
    return (m && m.days && m.days[date.slice(8)]) || null;
  }
  // What one local day is for a person: working, off, holiday or unknown.
  function dayInfo(data, who, date) {
    const p = data.space.people[who];
    const offEv = Object.values(data.events).find(e => e.kind === 'off' && isFor(e, who) &&
      occurrences(e, toTs(date, '00:00', p.tz), toTs(addDays(date, 1), '00:00', p.tz)).some(o => date >= o.date && date <= o.last));
    const holiday = p.holidays ? HK_HOLIDAYS[date] || null : null;
    if (offEv) return { off: true, label: offEv.title || 'Day off', holiday, leave: true };
    if (p.kind === 'office') {
      if (holiday) return { off: true, label: holiday, holiday };
      if (!p.workdays.includes(dow(date))) return { off: true, label: 'Weekend' };
      return { work: { s: p.start, e: p.end, label: 'Work' } };
    }
    const s = shiftOn(data, who, date);
    if (!s) return { unknown: true };
    if (!s.s) return { off: true, label: s.c || 'Day off', code: s.c, shift: s };
    return { work: { s: s.s, e: s.e, label: s.c || 'Shift' }, code: s.c, shift: s };
  }
  function cut(list, busy) { // list minus busy
    for (const b of busy) list = list.flatMap(x => b.end <= x.start || b.start >= x.end ? [x] :
      [{ ...x, end: b.start }, { ...x, start: b.end }].filter(y => y.end - y.start >= 15 * MIN));
    return list;
  }
  // Everything on a person's clock between two moments, sorted.
  function blocks(data, who, from, to) {
    const p = data.space.people[who], work = [], evs = [], allday = [];
    let sleep = [];
    const d0 = addDays(wall(from, p.tz).date, -2), d1 = addDays(wall(to, p.tz).date, 1);
    for (let d = d0; d <= d1; d = addDays(d, 1)) {
      const i = dayInfo(data, who, d);
      if (i.work) {
        const start = toTs(d, i.work.s, p.tz), over = i.work.e <= i.work.s;
        const end = toTs(over ? addDays(d, 1) : d, i.work.e, p.tz);
        work.push({ type: 'work', title: i.work.label, start, end, who });
        // After a night shift people sleep in the daytime.
        if (over && wall(end, p.tz).h >= 4 && wall(end, p.tz).h < 12)
          sleep.push({ type: 'sleep', title: 'Probably asleep', start: end + HOUR, end: end + 8 * HOUR, who });
      }
      if (p.sleep && p.sleep.s && p.sleep.e) sleep.push({ type: 'sleep', title: 'Probably asleep', who,
        start: toTs(d, p.sleep.s, p.tz), end: toTs(p.sleep.e <= p.sleep.s ? addDays(d, 1) : d, p.sleep.e, p.tz) });
    }
    for (const [id, ev] of Object.entries(data.events)) if (isFor(ev, who)) for (const o of occurrences(ev, from, to)) {
      const b = { type: ev.allday ? 'allday' : 'event', kind: ev.kind, title: ev.title, start: o.start, end: o.end, who, id, ev };
      (ev.allday ? allday : evs).push(b);
    }
    sleep = cut(sleep, [...work, ...evs]);
    sleep.sort((a, b) => a.start - b.start);
    sleep = sleep.reduce((l, x) => { const q = l[l.length - 1];
      if (q && x.start <= q.end) q.end = Math.max(q.end, x.end); else l.push({ ...x }); return l; }, []);
    return [...work, ...sleep, ...evs, ...allday].filter(b => b.end > from && b.start < to)
      .sort((a, b) => a.start - b.start || b.end - a.end);
  }
  const RANK = { event: 0, work: 1, sleep: 2 };
  function status(data, who, t) {
    const p = data.space.people[who], all = blocks(data, who, t - 36 * HOUR, t + 72 * HOUR);
    const timed = all.filter(b => b.type !== 'allday');
    const now = timed.filter(b => b.start <= t && b.end > t).sort((a, b) => RANK[a.type] - RANK[b.type] || b.start - a.start)[0];
    const note = all.find(b => b.type === 'allday' && b.start <= t && b.end > t && b.kind !== 'off');
    const next = timed.find(b => b.start > t && b.type !== 'sleep') || null;
    const di = dayInfo(data, who, wall(t, p.tz).date);
    if (now) return { type: now.type, title: now.title, until: now.end, next, note, block: now, day: di };
    const following = timed.find(b => b.start > t);
    return { type: 'free', title: di.unknown ? 'No shift added' : di.off ? 'Day off' : 'Free', until: following ? following.start : null, next, note, day: di };
  }
  // Times when both are awake with nothing on.
  function bothFree(data, from, to, min = 30 * MIN) {
    const busy = ['a', 'b'].flatMap(w => blocks(data, w, from, to).filter(b => b.type !== 'allday'));
    return cut([{ start: from, end: to }], busy).filter(x => x.end - x.start >= min);
  }

  /* ---------- reading a timetable ---------- */
  const MON = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
  const OFF = /^(off|d\/?o|r\/?d|rest( day)?|day ?off|a\/?l|annual leave|leave|hol(iday)?|ph|x|-+|–|休|休息|例假|放假)$/i;
  const validDay = (y, m, d) => m >= 1 && m <= 12 && d >= 1 && d <= monthLen(`${y}-${p2(m)}`) ? `${y}-${p2(m)}-${p2(d)}` : null;
  function text(c) {
    if (c == null) return '';
    if (c instanceof Date) { const s = c.toISOString(); return c.getUTCFullYear() < 1901 ? s.slice(11, 16) : s.slice(0, 10); }
    if (typeof c === 'number' && c > 0 && c < 1) { const m = Math.round(c * 1440); return p2(Math.floor(m / 60)) + ':' + p2(m % 60); }
    return String(c).replace(/\s+/g, ' ').trim();
  }
  function parseDate(raw, ym) {
    let s = raw.toLowerCase().replace(/^(mon|tue|wed|thu|fri|sat|sun)[a-z]*[ ,.]*/, '').replace(/[ ,.]*\(?(mon|tue|wed|thu|fri|sat|sun)[a-z]*\)?$/, '').trim();
    const [Y, M] = ym.split('-').map(Number);
    // A date with no year is put in the year nearest the month being filled in.
    const near = m => m - M > 6 ? Y - 1 : M - m > 6 ? Y + 1 : Y;
    const yr = y => y.length === 2 ? 2000 + +y : +y;
    let m;
    if ((m = s.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})( 00:00(:00)?)?$/))) return validDay(+m[1], +m[2], +m[3]);
    if ((m = s.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4}|\d{2})$/))) return validDay(yr(m[3]), +m[2], +m[1]);
    if ((m = s.match(/^(\d{1,2})\/(\d{1,2})$/))) return validDay(near(+m[2]), +m[2], +m[1]);
    if ((m = s.match(/^(\d{1,2})(?:st|nd|rd|th)?[ -]?([a-z]{3})[a-z]*[ ,-]*(\d{4}|\d{2})?$/)) && MON.includes(m[2])) {
      const k = MON.indexOf(m[2]) + 1; return validDay(m[3] ? yr(m[3]) : near(k), k, +m[1]); }
    if ((m = s.match(/^([a-z]{3})[a-z]* (\d{1,2})(?:st|nd|rd|th)?[ ,]*(\d{4})?$/)) && MON.includes(m[1])) {
      const k = MON.indexOf(m[1]) + 1; return validDay(m[3] ? +m[3] : near(k), k, +m[2]); }
    if ((m = s.match(/^(\d{1,2})(?:st|nd|rd|th)?$/))) return validDay(Y, M, +m[1]);
    return null;
  }
  function clock(h, m, ap) {
    h = +h; m = +(m || 0);
    if (ap) { if (h > 12) return null; h = h % 12 + (/p/i.test(ap) ? 12 : 0); }
    if (h === 24 && !m) h = 0;
    return h < 24 && m < 60 ? p2(h) + ':' + p2(m) : null;
  }
  const T = '(\\d{1,2})(?:[:.h]?(\\d{2}))?\\s*(am|pm)?';
  const RANGE = new RegExp(`(?:^|[^\\d])${T}\\s*(?:-|–|—|to|until)\\s*${T}(?!\\d)`, 'i');
  // One cell such as "E", "Night", "07:30-15:30" or "Off".
  function entry(s, types) {
    if (!s) return null;
    const t = types.find(x => [x.code, x.name].some(n => n && n.toLowerCase() === s.toLowerCase()));
    if (t) return t.s ? { c: t.name, s: t.s, e: t.e } : { c: t.name };
    if (OFF.test(s)) return { c: 'Day off' };
    const m = s.match(RANGE);
    if (m) {
      const a = clock(m[1], m[2], m[3] || (m[6] && +m[1] <= +m[4] && +m[1] !== 12 && +m[4] !== 12 ? m[6] : '')), b = clock(m[4], m[5], m[6]);
      if (a && b && a !== b) {
        const name = s.replace(m[0], ' ').replace(/[()|,;]/g, ' ').trim();
        const nt = types.find(x => [x.code, x.name].some(n => n && n.toLowerCase() === name.toLowerCase()));
        return { c: nt ? nt.name : name || 'Shift', s: a, e: b };
      }
    }
    return { unknown: s };
  }
  /* rows: array of arrays. Reads three layouts:
     one row per date, one row per person with dates across, or a month grid.
     Returns people: { name: { 'YYYY-MM-DD': {c,s,e} | {unknown} } } */
  function readRoster(rows, ym, types) {
    rows = rows.map(r => r.map(text)).filter(r => r.some(Boolean));
    const dates = rows.map(r => r.map(c => parseDate(c, ym)));
    const heads = [];
    dates.forEach((d, i) => { const n = d.filter(Boolean).length, filled = rows[i].filter(Boolean).length;
      const ds = d.filter(Boolean), rising = ds.every((x, k) => !k || x > ds[k - 1]);
      if (rising && n >= 5) heads.push(i); else if (rising && n && n === filled && n >= 1) heads.push(-i - 1); });
    const strong = heads.filter(i => i >= 0);
    const people = {};
    const put = (name, date, e) => { if (e && !(e.unknown && /^(mon|tue|wed|thu|fri|sat|sun)[a-z]*$/i.test(e.unknown))) (people[name] = people[name] || {})[date] = e; };
    if (strong.length) {
      const all = heads.map(i => i < 0 ? -i - 1 : i).sort((a, b) => a - b);
      const use = strong.length > 1 ? all : strong; // month grids can start with a short week
      use.forEach((h, k) => {
        for (let r = h + 1; r < (use[k + 1] ?? rows.length); r++) {
          const firstCol = dates[h].findIndex(Boolean);
          const label = rows[r].slice(0, firstCol).find(Boolean) || '';
          if (/^(days?|dates?|week.*)$/i.test(label) || rows[r].filter(Boolean).every(c => /^(m|t|w|f|s|mo|tu|we|th|fr|sa|su|mon|tue|wed|thu|fri|sat|sun)[a-z]*$/i.test(c) && c.length < 10 && !types.some(x => x.code.toLowerCase() === c.toLowerCase()))) continue;
          dates[h].forEach((d, c) => { if (d && rows[r][c]) put(label, d, entry(rows[r][c], types)); });
        }
      });
      return people;
    }
    // One row per date.
    let headRow = rows.find(r => r.some(c => /^date$/i.test(c)));
    const nameCol = headRow ? headRow.findIndex(c => /^(name|staff|employee|person)/i.test(c)) : -1;
    rows.forEach((r, i) => {
      let k = dates[i].findIndex(Boolean), date = dates[i][k], rest;
      if (k >= 0) rest = r.filter((c, j) => c && j !== k && j !== nameCol);
      else {
        const w = (r.find(Boolean) || '').split(' ');
        for (let n = Math.min(4, w.length - 1); n > 0 && !date; n--) {
          const d = parseDate(w.slice(0, n).join(' ').replace(/[:,]$/, ''), ym);
          if (d) { date = d; rest = [w.slice(n).join(' ').replace(/^[-:–] /, ''), ...r.filter(Boolean).slice(1)]; }
        }
      }
      if (!date) return;
      rest = rest.filter(c => !/^(mon|tue|wed|thu|fri|sat|sun)[a-z]*$/i.test(c));
      if (!rest.length) return;
      // Separate start and end columns become one range.
      const times = rest.filter(c => /^\d{1,2}[:.]\d{2}(:\d{2})?\s*(am|pm)?$/i.test(c)).map(c => c.replace(/^(\d+[:.]\d+):\d{2}/, '$1'));
      const words = rest.filter(c => !/^\d{1,2}[:.]\d{2}(:\d{2})?\s*(am|pm)?$/i.test(c));
      let e = null;
      if (times.length >= 2) e = entry(`${times[0]}-${times[1]}`, types), e.c = words[0] || 'Shift';
      else for (const c of words) { const x = entry(c, types); if (x && !x.unknown) { e = x; break; } e = e || x; }
      put(nameCol >= 0 ? r[nameCol] : '', date, e);
    });
    return people;
  }
  function csvRows(s) {
    s = s.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n');
    const first = s.split('\n').slice(0, 5).join('\n');
    const sep = first.includes('\t') ? '\t' : (first.match(/;/g) || []).length > (first.match(/,/g) || []).length ? ';' : ',';
    const rows = [[]]; let cell = '', q = false;
    for (let i = 0; i < s.length; i++) {
      const c = s[i];
      if (q) { if (c === '"') { if (s[i + 1] === '"') cell += '"', i++; else q = false; } else cell += c; }
      else if (c === '"' && !cell) q = true;
      else if (c === sep) rows[rows.length - 1].push(cell), cell = '';
      else if (c === '\n') rows[rows.length - 1].push(cell), cell = '', rows.push([]);
      else cell += c;
    }
    rows[rows.length - 1].push(cell);
    return rows;
  }
  function hash(s) { let a = 5381, b = 52711; for (let i = 0; i < s.length; i++) { a = a * 33 ^ s.charCodeAt(i); b = b * 31 ^ s.charCodeAt(i); a |= 0; b |= 0; } return (a >>> 0).toString(36) + (b >>> 0).toString(36); }
  // Calendar file to plain events, repeats written out between from and to.
  function readIcs(ICAL, src, tz, from, to) {
    const cal = new ICAL.Component(ICAL.parse(src)), out = [];
    const zones = {};
    for (const z of cal.getAllSubcomponents('vtimezone')) { const id = z.getFirstPropertyValue('tzid'); zones[id] = new ICAL.Timezone({ component: z, tzid: id }); }
    const known = id => { try { new Intl.DateTimeFormat('en', { timeZone: id }); return true; } catch { return false; } };
    const iso = t => `${t.year}-${p2(t.month)}-${p2(t.day)}`;
    const ts = (t, id) => {
      const d = iso(t), c = `${p2(t.hour)}:${p2(t.minute)}`;
      if (t.zone === ICAL.Timezone.utcTimezone) return Date.UTC(t.year, t.month - 1, t.day, t.hour, t.minute);
      if (id && known(id)) return toTs(d, c, id);
      if (id && zones[id]) { const x = t.clone(); x.zone = zones[id]; return x.toUnixTime() * 1000; }
      return toTs(d, c, tz);
    };
    const comps = cal.getAllSubcomponents('vevent'), overrides = {};
    for (const c of comps) if (c.hasProperty('recurrence-id')) (overrides[c.getFirstPropertyValue('uid')] ||= new Set()).add(c.getFirstPropertyValue('recurrence-id').toString());
    for (const c of comps) {
      if (String(c.getFirstPropertyValue('status')).toUpperCase() === 'CANCELLED' || !c.hasProperty('dtstart')) continue;
      const e = new ICAL.Event(c), sp = c.getFirstProperty('dtstart'), id = sp.getParameter('tzid');
      const eid = c.hasProperty('dtend') ? c.getFirstProperty('dtend').getParameter('tzid') : id;
      const add = (s, en) => {
        const all = s.isDate, a = all ? toTs(iso(s), '00:00', tz) : ts(s, id);
        let b = all ? toTs(iso(en), '00:00', tz) : ts(en, eid || id);
        if (b <= a) b = a + (all ? 24 : 1) * HOUR;
        if (b <= from || a >= to) return;
        const w = wall(a, tz), x = wall(all ? b - HOUR : b, tz);
        out.push({ id: 'i' + hash((e.uid || e.summary) + '|' + a), title: (e.summary || 'Busy').slice(0, 200), allday: all, date: w.date, endDate: x.date,
          start: all ? '' : w.time, end: all ? '' : x.time, tz, note: (e.location || '').slice(0, 200) });
      };
      if (e.isRecurring()) {
        const it = e.iterator(); let n, i = 0;
        while ((n = it.next()) && i++ < 5000) {
          const roughly = Date.UTC(n.year, n.month - 1, n.day);
          if (roughly > to + 48 * HOUR) break;
          if (overrides[e.uid]?.has(n.toString())) continue;
          const en = n.clone(); en.addDuration(e.duration); add(n, en);
        }
      } else add(e.startDate, e.endDate);
    }
    return out;
  }

  const api = { MIN, HOUR, HK_HOLIDAYS, HOLIDAYS_UNTIL, p2, wall, toTs, addDays, dow, monthLen, addMonths, daysBetween,
    occurrences, isFor, dayInfo, blocks, status, bothFree, parseDate, entry, readRoster, csvRows, readIcs, hash };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.Cal = api;
})(this);
