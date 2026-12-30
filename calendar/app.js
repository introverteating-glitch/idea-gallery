(function () {
'use strict';
const C = window.Cal, { HOUR, MIN, p2 } = C, $ = s => document.querySelector(s);
const main = $('#main'), tabs = $('#tabs'), dlg = $('#dlg');
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const WD = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'], WK = [1, 2, 3, 4, 5, 6, 0];
const MN = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const KINDS = { out: 'Outing with others', call: 'Call or time together', trip: 'Trip', off: 'Day off or leave (clears work)', other: 'Something else' };
const HK = 'Asia/Hong_Kong', UK = 'Europe/London';
const DEFAULT_TYPES = [
  { code: 'E', name: 'Early', s: '07:00', e: '15:00' }, { code: 'L', name: 'Late', s: '13:00', e: '21:00' },
  { code: 'LD', name: 'Long day', s: '07:30', e: '20:00' }, { code: 'N', name: 'Night', s: '21:00', e: '07:00' },
  { code: 'OFF', name: 'Day off', s: '', e: '' }, { code: 'AL', name: 'Leave', s: '', e: '' }];
const person = (o = {}) => ({ name: 'Hong Kong', email: '', tz: HK, kind: 'office', start: '09:00', end: '18:00', workdays: [1, 2, 3, 4, 5], holidays: true, sleep: { s: '00:00', e: '07:30' }, ...o });
const newPeople = () => ({ a: person(), b: person({ name: 'London', tz: UK, kind: 'shifts', holidays: false, types: DEFAULT_TYPES }) });

function sample(empty) {
  const out = { space: { people: newPeople(), sample: !empty }, events: {}, months: {}, me: 'a' };
  if (empty) return out;
  const lon = C.wall(Date.now(), UK).date, hk = C.wall(Date.now(), HK).date, T = DEFAULT_TYPES, cyc = [0, 0, 1, 4, 4, 2, 2, 4, 3, 3, 4, 4, 1, 1, 4];
  for (let i = -31; i < 45; i++) { const d = C.addDays(lon, i), t = T[cyc[(i + 60) % 15]]; (out.months['b_' + d.slice(0, 7)] ||= { days: {} }).days[d.slice(8)] = t.s ? { c: t.name, s: t.s, e: t.e } : { c: t.name }; }
  const ev = (id, who, title, kind, date, start, end, tz, x) => out.events[id] = { who, title, kind, date, endDate: end <= start ? C.addDays(date, 1) : date, start, end, tz, allday: false, note: '', ...x };
  ev('s1', 'a', 'Dinner with colleagues', 'out', hk, '19:00', '21:30', HK);
  ev('s2', 'a', 'Hiking with friends', 'out', C.addDays(hk, (6 - C.dow(hk) + 7) % 7 || 7), '10:00', '15:00', HK);
  ev('s3', 'b', 'Pub quiz', 'out', C.addDays(lon, 3), '19:30', '22:30', UK);
  ev('s4', 'ab', 'Sunday call', 'call', C.addDays(lon, (7 - C.dow(lon)) % 7 || 7), '13:00', '14:30', UK, { repeat: 'weekly' });
  return out;
}

let st = { state: 'loading' }, D, me, view = 'now', tz = null, day = null, month = null, brush = 0, photo = null, store;
const city = z => z === HK ? 'Hong Kong' : z === UK ? 'London' : z.split('/').pop().replace(/_/g, ' ');
const short = z => z === HK ? 'HK' : z === UK ? 'UK' : city(z);
const P = w => D.space.people[w];
const time = (ts, z) => C.wall(ts, z).time;
const nice = (d, yr) => `${WD[C.dow(d)]} ${+d.slice(8)} ${MN[+d.slice(5, 7) - 1].slice(0, 3)}${yr ? ' ' + d.slice(0, 4) : ''}`;
const dur = ms => { const m = Math.round(ms / MIN), h = Math.floor(m / 60); return h ? h + ' h' + (m % 60 ? ' ' + m % 60 + ' min' : '') : m + ' min'; };
const when = (ts, z, now) => { const d = C.wall(ts, z).date, t = C.wall(now, z).date; return (d === t ? '' : d === C.addDays(t, 1) ? 'tomorrow ' : nice(d).slice(0, 3) + ' ') + time(ts, z); };

let toastT;
function toast(msg, undo) {
  const t = $('#toast'); t.textContent = msg; clearTimeout(toastT);
  if (undo) { const b = document.createElement('button'); b.textContent = 'Undo'; b.onclick = () => { t.className = ''; run(undo()); }; t.append(b); }
  t.className = 'on'; toastT = setTimeout(() => { t.className = ''; }, undo ? 9000 : 4000);
}
const run = p => Promise.resolve(p).catch(e => toast('Not saved. ' + (e.code === 'permission-denied' ? 'This account can’t change the calendar.' : 'Check your connection and try again.')));

/* ---------- pictures ---------- */
function sky(h) {
  const [x, y] = h < 5 || h >= 20 ? ['#0b1437', '#2a3270'] : h < 7 ? ['#33306f', '#b8504a'] : h < 17 ? ['#1259a8', '#2676bd'] : ['#33276a', '#b84a3c'];
  return `background:linear-gradient(${x},${y})`;
}
const HKLINE = 'M0 104V70h14V52h12v18h8V40h14v30h6V22l9-10 9 10v48h8V46h16v-8h6v8h10v24h6V30l12-14v-12l2 0v12l12 14v40h8V56h14v-10h12v24h6V34h16v36h10V58h18v46z';
const LDLINE = 'M0 104V78h18v-8h20v8h10V34l3-4v-6l5-14 5 14v6l3 4v44h16V66h22v12h6l14-68h4l14 68h8V58c0-16 5-28 11-34 6 6 11 18 11 34v20h8V64h20v14h12v26z';
function skyline(z, h) {
  const lit = h < 7 || h >= 17, l = z === UK ? LDLINE : HKLINE, pts = z === UK ? [8, 24, 32, 86, 94, 158, 200, 212] : [5, 20, 40, 60, 66, 88, 100, 128, 134, 160, 190, 206];
  return `<svg viewBox="0 0 478 104" preserveAspectRatio="xMinYMax slice" aria-hidden="true"><path d="${l}" fill="#0a0f2b" opacity="${lit ? .75 : .38}"/><path d="${l}" transform="translate(239)" fill="#0a0f2b" opacity="${lit ? .75 : .38}"/>${lit ? [...pts, ...pts.map(x => x + 239)].map((x, i) => `<path d="M${x} ${80 + i % 3 * 6}h3v3h-3zM${x + 1} ${92}h3v3h-3z" fill="#ffd76a"/>`).join('') : ''}</svg>`;
}

/* ---------- now ---------- */
function panel(w, now) {
  const p = P(w), c = C.wall(now, p.tz), s = C.status(D, w, now);
  const night = c.h < 6 || c.h >= 19;
  const line2 = s.until ? `Until ${when(s.until, p.tz, now)}, ${dur(s.until - now)} left` : 'Nothing else planned';
  const title = s.type === 'work' ? (p.kind === 'office' ? 'At work' : /shift/i.test(s.title) ? 'On shift' : s.title + ' shift') : s.title;
  const other = tzOther(p.tz);
  return `<section class="sky" style="${sky(c.h + c.m / 60)}">
    <i class="orb" style="${night ? 'background:#eef0d8;box-shadow:inset -10px -4px 0 #c5c9b8' : 'background:#ffd94f'}"></i>${skyline(p.tz, c.h)}
    <span class="place">${esc(p.name)}${p.name === city(p.tz) ? '' : ', ' + esc(city(p.tz))}</span>
    <span class="time">${c.time}</span><span class="place">${nice(c.date)}${s.day.holiday ? ', ' + esc(s.day.holiday) : ''}</span>
    <span class="doing">${esc(title)}</span><span class="more">${line2}</span>
    ${s.note ? `<span class="more">${esc(s.note.title)}</span>` : ''}
    ${s.next ? `<span class="more">Next: ${esc(s.next.title)}, ${when(s.next.start, p.tz, now)} <span title="${esc(city(other))}">(${time(s.next.start, other)} ${short(other)})</span></span>` : ''}
    ${w === me ? '<button data-do="doing">Say what I’m doing</button>' : ''}</section>`;
}
const tzOther = z => P('a').tz === z ? P('b').tz : P('a').tz;
function slots(now, n) {
  return C.bothFree(D, now, now + 7 * 24 * HOUR, HOUR).slice(0, n);
}
function freeHtml(now) {
  const l = slots(now, 8);
  const missing = ['a', 'b'].filter(w => P(w).kind === 'shifts' && [0, 1, 2, 3, 4, 5, 6].some(i => C.dayInfo(D, w, C.addDays(C.wall(now, P(w).tz).date, i)).unknown));
  return `<div class="bar"><h2>Next times you’re both free</h2></div>
  ${l.length ? `<div class="free">${l.map(x => `<button class="slot" data-do="call" data-t="${x.start}" data-e="${x.end}"><b>${x.start <= now + MIN ? 'Now' : when(x.start, P(me).tz, now).replace(/^t/, 'T')}, for ${dur(x.end - x.start)}</b>${['a', 'b'].map(w => `${short(P(w).tz)} ${time(x.start, P(w).tz)} to ${time(x.end, P(w).tz)}`).join('<br>')}</button>`).join('')}</div>` : '<p class="note">No shared free hour in the next 7 days.</p>'}
  ${missing.length ? `<p class="note" style="margin-top:8px">Some of ${esc(P(missing[0]).name)}’s shifts for the next 7 days aren’t added yet, so these times may change.</p>` : ''}`;
}
function dayHtml(now) {
  const from = C.toTs(day, '00:00', tz), to = C.toTs(C.addDays(day, 1), '00:00', tz), H = 38, y = t => (Math.max(from, Math.min(to, t)) - from) / HOUR * H;
  const hours = Math.round((to - from) / HOUR), rule = z => `<div class="rule">${Array.from({ length: hours }, (_, i) => `<span style="top:${i * H + (i ? 0 : 9)}px">${time(from + i * HOUR, z)}</span>`).join('')}</div>`;
  const lane = w => {
    const all = C.blocks(D, w, from, to).filter(b => b.type !== 'allday');
    return `<div class="lane ${w}" data-lane="${w}" style="height:${hours * H}px">${all.sort((a, b) => (a.type === 'event') - (b.type === 'event')).map(b => {
      const t = y(b.start), h = Math.max(18, y(b.end) - t - 2), half = b.type === 'event' && all.some(o => o !== b && o.type === 'work' && o.start < b.end && o.end > b.start);
      const label = `<b>${esc(b.title)}</b>${h > 36 ? `${time(b.start, P(w).tz)} to ${time(b.end, P(w).tz)}` : ''}`;
      return b.id ? `<button class="blk event ${half ? 'half' : ''}" data-ev="${esc(b.id)}" style="top:${t}px;height:${h}px;${h < 30 ? 'padding-block:0' : ''}">${label}</button>` : `<div class="blk ${b.type}" style="top:${t}px;height:${h}px">${label}</div>`;
    }).join('')}</div>`;
  };
  const head = w => {
    const p = P(w), ds = [...new Set([C.wall(from, p.tz).date, C.wall(to - MIN, p.tz).date])];
    const info = ds.map(d => { const i = C.dayInfo(D, w, d); return `${ds.length > 1 ? WD[C.dow(d)] + ': ' : ''}${esc(i.unknown ? 'no shift added' : i.off ? i.label : i.work.label)}`; }).join('<br>');
    return `<div class="${w}"><b>${esc(p.name)}</b><span class="note">${info}</span>${C.blocks(D, w, from, to).filter(b => b.type === 'allday').map(b => `<button class="chip" data-ev="${esc(b.id)}">${esc(b.title)}</button>`).join('')}</div>`;
  };
  return `<div class="bar"><h2>${nice(day, true)}</h2>${tzSwitch()}<span class="seg"><button data-day="-1" aria-label="Previous day">‹</button><button data-day="0">Today</button><button data-day="1" aria-label="Next day">›</button></span><button class="main" data-do="add">Add plan</button></div>
  <div class="heads"><span class="note">${short(P('a').tz)}</span>${head('a')}<span></span>${head('b')}<span class="note" style="text-align:right">${short(P('b').tz)}</span></div>
  <div class="day" style="margin-top:12px">${rule(P('a').tz)}${lane('a')}<div class="gap" title="Both free">${C.bothFree(D, from, to).map(x => `<i style="top:${y(x.start)}px;height:${y(x.end) - y(x.start)}px"></i>`).join('')}</div>${lane('b')}${rule(P('b').tz)}
  ${now >= from && now < to ? `<div class="nowline" style="top:${y(now)}px"></div>` : ''}</div>
  <p class="note" style="margin-top:14px">The yellow line is when you’re both awake and free. Tap an empty hour to add a plan.</p>`;
}
const tzSwitch = () => `<span class="seg" role="group" aria-label="Show days in">${['a', 'b'].map(w => `<button data-tz="${esc(P(w).tz)}" aria-pressed="${tz === P(w).tz}">${short(P(w).tz)} time</button>`).join('')}</span>`;

/* ---------- week, month ---------- */
function weekHtml(now) {
  const mon = C.addDays(day, -((C.dow(day) + 6) % 7)), today = C.wall(now, tz).date;
  const rows = [0, 1, 2, 3, 4, 5, 6].map(i => {
    const d = C.addDays(mon, i), f = C.toTs(d, '00:00', tz), t = C.toTs(C.addDays(d, 1), '00:00', tz), pc = x => (Math.max(f, Math.min(t, x)) - f) / (t - f) * 100;
    const bar = b => `style="left:${pc(b.start)}%;width:${pc(b.end) - pc(b.start)}%"`;
    const rib = w => `<div class="rib ${w}">${C.blocks(D, w, f, t).filter(b => b.type !== 'allday').sort((a, b) => (a.type === 'event') - (b.type === 'event')).map(b => `<i class="${b.type}" ${bar(b)}></i>`).join('')}</div>`;
    const plans = [...new Set(['a', 'b'].flatMap(w => C.blocks(D, w, f, t).filter(b => b.id)).sort((x, y) => x.start - y.start).map(b => (b.ev.allday ? '' : time(Math.max(b.start, f), tz) + ' ') + b.title))];
    return `<button class="wk ${d === today ? 'today' : ''}" data-open="${d}"><span class="dn">${WD[C.dow(d)]}<b>${+d.slice(8)}</b></span><span>${rib('a')}${rib('b')}<div class="rib both">${C.bothFree(D, f, t).map(b => `<i ${bar(b)}></i>`).join('')}</div>${plans.length ? `<span class="note">${esc(plans.join(', '))}</span>` : ''}</span></button>`;
  }).join('');
  return `<div class="bar"><h2>Week of ${nice(mon, true).slice(4)}</h2>${tzSwitch()}<span class="seg"><button data-day="-7" aria-label="Previous week">‹</button><button data-day="0">This week</button><button data-day="7" aria-label="Next week">›</button></span></div>
  <div class="axis"><span>${short(tz)} time</span>${['00', '06', '12', '18'].map(h => `<span>${h}:00</span>`).join('')}</div>${rows}
  <div class="key"><span class="a"><i style="background:color-mix(in srgb,var(--c) 45%,var(--bg))"></i>${esc(P('a').name)} working</span><span class="b"><i style="background:color-mix(in srgb,var(--c) 45%,var(--bg))"></i>${esc(P('b').name)} working</span><span><i style="background:linear-gradient(90deg,var(--a) 50%,var(--b) 50%)"></i>Plans</span><span><i style="background:var(--line)"></i>Probably asleep</span><span><i style="background:var(--both)"></i>Both free</span></div>`;
}
const monthNav = extra => `<div class="bar"><h2>${MN[+month.slice(5) - 1]} ${month.slice(0, 4)}</h2>${extra || ''}<span class="seg"><button data-mon="-1" aria-label="Previous month">‹</button><button data-mon="0">This month</button><button data-mon="1" aria-label="Next month">›</button></span></div>`;
function grid(cell, cls = '') {
  const lead = (C.dow(month + '-01') + 6) % 7, n = C.monthLen(month);
  return `<div class="month ${cls}">${WK.map(d => `<span class="wd">${WD[d]}</span>`).join('')}${'<span class="cell empty"></span>'.repeat(lead)}${Array.from({ length: n }, (_, i) => cell(`${month}-${p2(i + 1)}`)).join('')}${'<span class="cell empty"></span>'.repeat((7 - (lead + n) % 7) % 7)}</div>`;
}
function monthHtml(now) {
  const evOn = (w, d) => { const z = P(w).tz; return Object.entries(D.events).filter(([, e]) => e.kind !== 'off' && C.isFor(e, w) && C.occurrences(e, C.toTs(d, '00:00', z), C.toTs(C.addDays(d, 1), '00:00', z)).some(o => e.allday ? d >= o.date && d <= o.last : C.wall(o.start, z).date === d)); };
  return monthNav('<button class="main" data-do="add">Add plan</button>') + grid(d => {
    const tags = ['a', 'b'].map(w => { const i = C.dayInfo(D, w, d); if (i.unknown) return '';
      return i.off ? (i.label === 'Weekend' ? '' : `<span class="tag off ${w}" title="${esc(i.label)}">${esc(i.label)}</span>`) : `<span class="tag ${w}" title="${esc(P(w).name + ' ' + i.work.s + ' to ' + i.work.e)}">${esc(i.work.label)}</span>`; }).join('');
    const seen = new Set(), evs = ['a', 'b'].flatMap(w => evOn(w, d).filter(([id]) => !seen.has(id) && seen.add(id)).map(([, e]) => `<span class="tag ev ${w}" title="${esc(e.title)}">${esc(e.title)}</span>`));
    return `<button class="cell ${d === C.wall(now, P(me).tz).date ? 'today' : ''}" data-open="${d}" aria-label="${nice(d)}"><span class="n">${+d.slice(8)}</span>${tags}${evs.slice(0, 3).join('')}${evs.length > 3 ? `<span class="note">+${evs.length - 3}</span>` : ''}</button>`;
  }) + `<div class="key"><span class="a"><i style="background:var(--c)"></i>${esc(P('a').name)}</span><span class="b"><i style="background:var(--c)"></i>${esc(P('b').name)}</span><span>Each person’s days are in their own local date.</span></div>
  ${month + '-01' > C.HOLIDAYS_UNTIL ? '<p class="note">Hong Kong public holidays are loaded up to December 2027.</p>' : ''}`;
}

/* ---------- shifts ---------- */
const shiftWho = () => ['a', 'b'].filter(w => P(w).kind === 'shifts');
let sw = null;
function shiftsHtml() {
  const l = shiftWho();
  const imp = `<div class="drop"><h3>Upload a timetable or calendar</h3><p class="note">Excel (.xlsx), CSV or calendar file (.ics). A photo or PDF is shown beside the month so you can copy it in with a few taps.</p>
    <input type="file" id="file" aria-label="Choose a timetable or calendar file" accept=".xlsx,.csv,.tsv,.txt,.ics,image/*,.pdf">
    <label>Or paste it here<textarea id="paste" rows="3" placeholder="1 Jan  Early&#10;2 Jan  07:30-15:30&#10;3 Jan  Off"></textarea></label><div class="acts"><button data-do="paste">Read pasted text</button></div></div>`;
  if (!l.length) return `<div class="bar"><h2>Shifts</h2></div><p>Nobody works shifts at the moment. You can change that in Settings. Calendar files can still be added here.</p>${imp}`;
  if (!l.includes(sw)) sw = l.includes(me) ? me : l[0];
  const types = P(sw).types, cur = Math.min(brush, types.length);
  return monthNav() + `<p style="margin-bottom:12px">Pick a shift, then tap the days ${esc(P(sw).name)} works it. Tap again to clear a day.</p>
  ${l.length > 1 ? `<span class="seg" style="margin-bottom:12px">${l.map(w => `<button data-sw="${w}" aria-pressed="${w === sw}">${esc(P(w).name)}</button>`).join('')}</span>` : ''}
  <div class="types">${types.map((t, i) => `<button data-brush="${i}" aria-pressed="${i === cur}">${esc(t.name)}<small>${t.s ? t.s + ' to ' + t.e : 'Not working'}</small></button>`).join('')}<button data-do="types">Edit shift times</button></div>
  ${photo ? (photo.pdf ? `<p><a href="${photo.url}" target="_blank" rel="noopener">Open ${esc(photo.name)}</a> in another tab to copy it in.</p>` : `<img class="photo" src="${photo.url}" alt="Your timetable photo">`) : ''}
  ${grid(d => { const s = C.dayInfo(D, sw, d).shift || (D.months[sw + '_' + month]?.days || {})[d.slice(8)]; return `<button class="cell" data-paint="${d}" ${s && s.s ? 'data-on' : ''} aria-label="${nice(d)}, ${esc(s ? s.c : 'empty')}"><span class="n">${+d.slice(8)}</span>${s ? `<b>${esc(s.c)}</b>${s.s ? `<span>${s.s}<br>${s.e}</span>` : ''}` : ''}</button>`; }, 'paint ' + sw + '-paint')}${imp}`;
}

/* ---------- settings ---------- */
function personForm(p, w, cloud) {
  const zones = [HK, UK, ...(p.tz !== HK && p.tz !== UK ? [p.tz] : [])];
  return `<fieldset class="${w}" style="border:0;padding:0;margin:0"><h2 style="color:var(--c)">${esc(p.name)}</h2>
  <label>Name<input id="${w}-name" value="${esc(p.name)}" maxlength="30"></label>
  ${cloud ? `<label>Gmail address<input id="${w}-email" type="email" value="${esc(p.email)}" autocomplete="off" ${w === cloud ? 'readonly' : ''}></label>` : ''}
  <label>Time zone<select id="${w}-tz">${zones.map(z => `<option value="${z}" ${z === p.tz ? 'selected' : ''}>${city(z)}</option>`).join('')}</select></label>
  <label>Work pattern<select id="${w}-kind"><option value="office" ${p.kind === 'office' ? 'selected' : ''}>Same hours every week</option><option value="shifts" ${p.kind === 'shifts' ? 'selected' : ''}>Shifts that change each month</option></select></label>
  <div data-office="${w}" ${p.kind === 'office' ? '' : 'hidden'}><div class="row"><label>Starts<input id="${w}-start" type="time" value="${p.start || '09:00'}"></label><label>Finishes<input id="${w}-end" type="time" value="${p.end || '18:00'}"></label></div>
  <div class="checks">${WK.map(d => `<label><input type="checkbox" id="${w}-wd${d}" ${p.workdays.includes(d) ? 'checked' : ''}>${WD[d]}</label>`).join('')}</div>
  <div class="checks"><label><input type="checkbox" id="${w}-hol" ${p.holidays ? 'checked' : ''}>Off on Hong Kong public holidays</label></div></div>
  <div class="row"><label>Usually asleep from<input id="${w}-ss" type="time" value="${p.sleep?.s || ''}"></label><label>Until<input id="${w}-se" type="time" value="${p.sleep?.e || ''}"></label></div></fieldset>`;
}
function readPerson(w, old) {
  const v = i => $(`#${w}-${i}`).value;
  const kind = v('kind');
  return { ...old, name: v('name').trim() || old.name, email: ($(`#${w}-email`) ? v('email') : old.email || '').trim().toLowerCase(), tz: v('tz'), kind, start: v('start') || '09:00', end: v('end') || '18:00',
    workdays: WK.filter(d => $(`#${w}-wd${d}`).checked), holidays: $(`#${w}-hol`).checked, sleep: { s: v('ss'), e: v('se') }, types: old.types || (kind === 'shifts' ? DEFAULT_TYPES : null) };
}
const people2 = (pa, cloud) => `<div class="cols">${personForm(pa.a, 'a', cloud)}${personForm(pa.b, 'b', cloud)}</div>`;
function checkMails(p) {
  const l = [p.a.email, p.b.email].filter(Boolean);
  if (l.some(e => !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e))) return 'Check the Gmail address, it doesn’t look complete.';
  if (l.length === 2 && l[0] === l[1]) return 'The two Gmail addresses must be different.';
  return p.a.tz === p.b.tz ? 'Choose a different time zone for each person.' : '';
}
function settingsHtml() {
  return `<div class="bar"><h2>Settings</h2></div>${people2(D.space.people, store.demo ? '' : me)}<p id="serr" class="err"></p>
  <div class="acts"><button class="main" data-do="saveset">Save settings</button>${store.demo ? '<button data-do="switch">View as ' + esc(P(me === 'a' ? 'b' : 'a').name) + '</button><button data-do="empty">Clear the sample plans</button><button data-do="sample">Bring back the sample</button>' : '<button data-do="out">Sign out</button>'}</div>
  ${store.demo ? '' : `<p class="note" style="margin-top:12px">Signed in as ${esc(st.email)}. Only the two Gmail addresses above can open this calendar.</p>`}`;
}

/* ---------- drawing ---------- */
const TABS = { now: 'Today', week: 'Week', month: 'Month', shifts: 'Shifts', settings: 'Settings' };
function draw() {
  const now = Date.now();
  tabs.hidden = st.state !== 'ready';
  if (st.state !== 'ready') { main.innerHTML = gate(); return; }
  if (!tz || ![P('a').tz, P('b').tz].includes(tz)) tz = P(me).tz;
  day ||= C.wall(now, tz).date; month ||= day.slice(0, 7);
  tabs.innerHTML = Object.entries(TABS).map(([k, v]) => `<button data-view="${k}" ${k === view ? 'aria-current="page"' : ''}>${v}</button>`).join('');
  const demo = store.demo ? `<div class="demo"><span>Preview${D.space.sample ? ' with made-up shifts and plans' : ''}. It saves only in this browser. Gmail login and sharing start once it’s connected.</span><button data-do="switch">View as ${esc(P(me === 'a' ? 'b' : 'a').name)}</button></div>` : '';
  main.innerHTML = demo + ({ now: () => `<div id="live">${live(now)}</div>` + dayHtml(now), week: () => weekHtml(now), month: () => monthHtml(now), shifts: shiftsHtml, settings: settingsHtml })[view]();
}
const live = now => `<div class="skies">${panel('a', now)}${panel('b', now)}</div>${freeHtml(now)}`;
setInterval(() => { // keep the clocks right without disturbing the page
  if (st.state !== 'ready' || view !== 'now' || document.hidden) return;
  const now = Date.now(), el = $('#live'); if (!el) return;
  const x = $('.free')?.scrollLeft; el.innerHTML = live(now); if (x) $('.free').scrollLeft = x;
  const n = $('.nowline'); if (n) { const f = C.toTs(day, '00:00', tz); n.style.top = (now - f) / HOUR * 38 + 'px'; n.hidden = now >= C.toTs(C.addDays(day, 1), '00:00', tz); }
}, 20000);
document.addEventListener('visibilitychange', () => { if (!document.hidden && view === 'now' && st.state === 'ready') draw(); });

function gate() {
  if (st.state === 'loading') return '<p class="wait">Opening the calendar…</p>';
  if (st.state === 'error') return `<div class="hello"><h2>Something went wrong</h2><p>${esc(st.error)}</p><div class="acts"><button data-do="reload">Try again</button><button data-do="out">Sign out</button></div></div>`;
  if (st.state === 'out') return `<div class="hello"><h2>See each other’s day, wherever you are</h2><p>One calendar for two time zones: work, shifts, plans, and when you’re both free.</p><button class="main" data-do="in">Sign in with Google</button><p id="serr" class="err"></p></div>`;
  if (st.state === 'invited') return `<div class="hello"><h2>You’ve been invited</h2>${st.invites.map(([id, s], i) => { const o = s.people.a.email === st.email ? s.people.b : s.people.a; return `<p>${esc(o.name)} (${esc(o.email)}) shared a calendar with you.</p><button class="main" data-join="${i}">Join the calendar</button>`; }).join('')}<div class="acts"><button data-do="out">Use another account</button></div></div>`;
  const pa = newPeople(), w = st.slot || 'a'; pa[w].email = st.email;
  return `<div class="hello" style="padding-bottom:0"><h2>Set up your calendar</h2><p>If your partner already made one, ask them to put <b>${esc(st.email)}</b> in their settings, then sign in again. Otherwise fill this in once for both of you.</p>
  <label>I am the one in<select id="slot"><option value="a" ${w === 'a' ? 'selected' : ''}>Hong Kong</option><option value="b" ${w === 'b' ? 'selected' : ''}>London</option></select></label></div>${people2(pa, w)}<p id="serr" class="err"></p><div class="acts"><button class="main" data-do="create">Create calendar</button><button data-do="out">Use another account</button></div>`;
}

/* ---------- dialogs ---------- */
function eventDlg(id, init) {
  const e = id ? D.events[id] : { who: me, title: '', kind: 'out', allday: false, repeat: '', note: '', ...init };
  const o = (v, t, c) => `<option value="${v}" ${v === c ? 'selected' : ''}>${esc(t)}</option>`;
  dlg.innerHTML = `<form method="dialog"><h2>${id ? 'Change plan' : init?.head || 'Add a plan'}</h2>
  <label>What<input id="f-title" value="${esc(e.title)}" maxlength="200" placeholder="Dinner with Sam"></label>
  <div class="row"><label>Who<select id="f-who">${o('a', P('a').name, e.who)}${o('b', P('b').name, e.who)}${o('ab', 'Both of us', e.who)}</select></label>
  <label>Type<select id="f-kind">${Object.entries(KINDS).map(([k, v]) => o(k, v, e.kind)).join('')}</select></label></div>
  <div class="checks"><label><input type="checkbox" id="f-all" ${e.allday ? 'checked' : ''}>All day</label></div>
  <div class="row"><label>From<input type="date" id="f-date" value="${e.date}" required></label><label id="l-start">Starts<input type="time" id="f-start" value="${e.start || '19:00'}"></label></div>
  <div class="row"><label>To<input type="date" id="f-end-date" value="${e.endDate || e.date}"></label><label id="l-end">Ends<input type="time" id="f-end" value="${e.end || '21:00'}"></label></div>
  <label>Times are in<select id="f-tz">${['a', 'b'].map(w => o(P(w).tz, city(P(w).tz) + ' time', e.tz)).join('')}</select></label><p class="note" id="f-other"></p>
  <label>Repeats<select id="f-rep">${o('', 'Does not repeat', e.repeat || '')}${o('weekly', 'Every week', e.repeat)}</select></label>
  <label>Notes<input id="f-note" value="${esc(e.note)}" maxlength="500" placeholder="Where, who with"></label><p class="err" id="f-err"></p>
  <div class="acts">${id ? '<button type="button" class="del" id="f-del">Delete</button>' : ''}<button type="button" id="f-no">Cancel</button><button class="main" id="f-ok">Save</button></div></form>`;
  const g = i => $('#f-' + i), read = () => ({ who: g('who').value, title: g('title').value.trim(), kind: g('kind').value, allday: g('all').checked, date: g('date').value, endDate: g('end-date').value || g('date').value,
    start: g('all').checked ? '' : g('start').value, end: g('all').checked ? '' : g('end').value, tz: g('tz').value, repeat: g('rep').value, note: g('note').value.trim() });
  let gap = C.daysBetween(e.date, e.endDate || e.date), prev = e.date;
  const sync = ev => {
    if (ev?.target === g('kind') && g('kind').value === 'off') g('all').checked = true;
    if (ev?.target === g('who') && !id && g('who').value !== 'ab') g('tz').value = P(g('who').value).tz;
    if (ev?.target === g('date') && g('date').value) { gap = prev ? Math.max(0, C.daysBetween(prev, g('end-date').value || prev)) : gap; g('end-date').value = C.addDays(g('date').value, gap); prev = g('date').value; }
    if ((ev?.target === g('start') || ev?.target === g('end')) && g('end').value && g('start').value) {
      if (g('end').value <= g('start').value && g('end-date').value === g('date').value) g('end-date').value = C.addDays(g('date').value, 1);
      else if (g('end').value > g('start').value && C.daysBetween(g('date').value, g('end-date').value) === 1) g('end-date').value = g('date').value;
    }
    const all = g('all').checked; $('#l-start').hidden = $('#l-end').hidden = all;
    const v = read(), z = tzOther(v.tz);
    g('other').textContent = !all && v.date && v.start && v.end ? `That’s ${when(C.toTs(v.date, v.start, v.tz), z, C.toTs(v.date, v.start, v.tz))} to ${time(C.toTs(v.endDate, v.end, v.tz), z)} on ${nice(C.wall(C.toTs(v.date, v.start, v.tz), z).date)} in ${city(z)}.` : '';
  };
  dlg.firstChild.oninput = sync; sync();
  g('no').onclick = () => dlg.close();
  if (id) g('del').onclick = () => { const old = D.events[id]; dlg.close(); run(store.saveEvents([[id, null]]).then(() => toast('Deleted.', () => store.saveEvents([[id, old]])))); };
  dlg.firstChild.onsubmit = x => {
    x.preventDefault(); const v = read(); if (!v.title && v.kind === 'off') v.title = 'Day off';
    const bad = !v.title ? 'Say what the plan is.' : !v.date ? 'Choose a date.' : v.endDate < v.date ? 'The end is before the start.' : !v.allday && (!v.start || !v.end) ? 'Fill in both times.' :
      !v.allday && C.toTs(v.endDate, v.end, v.tz) <= C.toTs(v.date, v.start, v.tz) ? 'The end is before the start.' : '';
    if (bad) { $('#f-err').textContent = bad; return; }
    if (v.repeat === 'weekly' && C.daysBetween(v.date, v.endDate) > 6) { $('#f-err').textContent = 'A weekly plan can last 6 days at most.'; return; }
    dlg.close(); run(store.saveEvents([[id || store.newId(), { ...v, by: me, ...(e.src ? { src: e.src } : {}) }]]).then(() => toast('Saved.')));
  };
  dlg.showModal(); if (!id) g('title').focus();
}
function timed(start, end, w, x) { const z = P(w).tz, s = C.wall(start, z), e = C.wall(end, z); return { who: w, date: s.date, endDate: e.date, start: s.time, end: e.time, tz: z, ...x }; }
function typesDlg() {
  let l = P(sw).types.map(t => ({ ...t }));
  const keep = () => { l = [...dlg.querySelectorAll('.tt')].map((r, i) => ({ ...l[i], name: r.children[0].value, s: r.children[1].value, e: r.children[2].value })); };
  const show = () => {
    dlg.innerHTML = `<form><h2>Shift times</h2><p class="note">Leave the times empty for days that aren’t worked. A finish earlier than the start means the next morning. Days already filled in keep their old times.</p>
    ${l.map((t, i) => `<div class="tt"><input id="t-n${i}" value="${esc(t.name)}" maxlength="24" aria-label="Shift name"><input id="t-s${i}" type="time" value="${t.s}" aria-label="Starts"><input id="t-e${i}" type="time" value="${t.e}" aria-label="Finishes"><button type="button" data-rm="${i}" aria-label="Remove ${esc(t.name)}">✕</button></div>`).join('')}
    <p class="err" id="t-err"></p><div class="acts"><button type="button" id="t-add" style="margin-right:auto">Add a shift</button><button type="button" id="t-no">Cancel</button><button class="main">Save</button></div></form>`;
    $('#t-add').onclick = () => { keep(); l.push({ code: '', name: '', s: '09:00', e: '17:00' }); show(); };
    $('#t-no').onclick = () => dlg.close();
    dlg.querySelectorAll('[data-rm]').forEach(b => { b.onclick = () => { keep(); l.splice(+b.dataset.rm, 1); show(); }; });
    dlg.firstChild.onsubmit = x => { x.preventDefault(); keep(); l = l.map(t => ({ ...t, name: t.name.trim() })).filter(t => t.name);
      if (!l.length || l.some(t => !t.s !== !t.e || (t.s && t.s === t.e))) { $('#t-err').textContent = l.length ? 'Each shift needs both a start and a finish, or neither.' : 'Keep at least one shift.'; return; }
      dlg.close(); run(store.saveSpace({ people: { ...D.space.people, [sw]: { ...P(sw), types: l } } }).then(() => toast('Shift times saved.'))); };
  };
  show(); dlg.showModal();
}

/* ---------- uploads ---------- */
let impReady;
const loadScript = src => new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = no; document.head.append(s); });
const importer = () => impReady ||= loadScript('vendor-imp.js').catch(e => { impReady = null; throw e; });
async function readFile(f) {
  const n = f.name.toLowerCase();
  if (f.type.startsWith('image/') || n.endsWith('.pdf')) { if (photo) URL.revokeObjectURL(photo.url); photo = { url: URL.createObjectURL(f), name: f.name, pdf: n.endsWith('.pdf') }; draw(); window.scrollTo({ top: 0 }); toast('Now pick a shift and tap its days.'); return; }
  try {
    if (n.endsWith('.ics')) { await importer(); return icsDlg(await f.text(), f.name); }
    if (n.endsWith('.xlsx')) {
      await importer(); const r = await window.Imp.readSheets(f), sheets = r.length && r[0] && r[0].data ? r.map(s => [s.sheet, s.data]) : [['', r]];
      return rosterDlg(sheets, f.name);
    }
    if (n.endsWith('.xls')) return toast('Save this as .xlsx or CSV first, then upload it again.');
    rosterDlg([['', C.csvRows(await f.text())]], f.name);
  } catch (e) { console.error(e); toast('Couldn’t read that file. Try CSV, or tap the days in by hand.'); }
}
function rosterDlg(sheets, name) {
  if (!shiftWho().length) return toast('Set someone to shifts in Settings first.');
  let ym = month, sheet = 0, who = '', fix = {};
  const show = () => {
    const types = [...P(sw).types, ...Object.entries(fix).filter(([, v]) => v).map(([c, v]) => ({ code: c, ...v }))];
    const people = C.readRoster(sheets[sheet][1], ym, types), names = Object.keys(people);
    if (!names.includes(who)) who = names.find(x => x && x.toLowerCase().includes(P(sw).name.toLowerCase())) ?? names[0];
    const days = Object.entries(people[who] || {}).sort(), unknown = [...new Set(days.filter(([, e]) => e.unknown).map(([, e]) => e.unknown))], ok = days.filter(([, e]) => !e.unknown);
    dlg.innerHTML = `<form><h2>${ok.length || unknown.length ? 'Check before adding' : 'No shifts found'}</h2><p class="note">${esc(name)}</p>
    ${sheets.length > 1 ? `<label>Sheet<select id="r-sheet">${sheets.map((s, i) => `<option value="${i}" ${i === sheet ? 'selected' : ''}>${esc(s[0])}</option>`).join('')}</select></label>` : ''}
    <label>Month, for dates shown as a day number only<input id="r-ym" type="month" value="${ym}"></label>
    ${names.length > 1 ? `<label>Whose row is it?<select id="r-who">${names.map(x => `<option ${x === who ? 'selected' : ''} value="${esc(x)}">${esc(x || 'No name')}</option>`).join('')}</select></label>` : ''}
    ${unknown.length ? `<h3 style="margin-top:16px">What do these mean?</h3><p class="note">Leave the times empty if it’s a day off. Anything not ticked is skipped.</p>${unknown.map((u, i) => `<div class="row"><label><input type="checkbox" id="u-c${i}">${esc(u)}</label><label>Starts<input type="time" id="u-s${i}"></label><label>Finishes<input type="time" id="u-e${i}"></label></div>`).join('')}<div class="acts"><button type="button" id="r-fix">Use these</button></div>` : ''}
    ${ok.length ? `<ul class="list">${ok.map(([d, e]) => `<li>${nice(d, true)}: <b>${esc(e.c)}</b>${e.s ? ` ${e.s} to ${e.e}` : ''}</li>`).join('')}</ul><p class="note">These replace what’s there on those days.</p>` : unknown.length ? '' : '<p style="margin-top:12px">I looked for dates with a shift name or times such as 07:30-15:30. Upload a photo instead and tap the days in.</p>'}
    <div class="acts"><button type="button" id="r-no">Cancel</button>${ok.length ? `<button class="main">Add ${ok.length} days</button>` : ''}</div></form>`;
    const on = (id, f) => { const x = $(id); if (x) x.onchange = () => { f(x.value); show(); }; };
    on('#r-sheet', v => { sheet = +v; who = ''; }); on('#r-ym', v => { if (v) ym = v; }); on('#r-who', v => { who = v; });
    $('#r-no').onclick = () => dlg.close();
    if ($('#r-fix')) $('#r-fix').onclick = () => { unknown.forEach((u, i) => { const s = $('#u-s' + i).value, e = $('#u-e' + i).value; if ($('#u-c' + i).checked || (s && e)) fix[u] = { name: u, s: s && e ? s : '', e: s && e ? e : '' }; }); show(); };
    dlg.firstChild.onsubmit = x => { x.preventDefault(); if (!ok.length) return;
      const next = Object.fromEntries(ok), old = Object.fromEntries(ok.map(([d]) => [d, D.months[sw + '_' + d.slice(0, 7)]?.days?.[d.slice(8)] || null])), w = sw;
      month = ok[0][0].slice(0, 7); dlg.close(); run(store.saveDays(w, next).then(() => toast(`Added ${ok.length} days.`, () => store.saveDays(w, old)))); };
  };
  show(); dlg.showModal();
}
function icsDlg(src, name) {
  const now = Date.now(); let who = me, as = P(me).kind === 'shifts' ? 'shift' : 'plan';
  const show = () => {
    const list = C.readIcs(window.Imp.ICAL, src, P(who).tz, now - 31 * 24 * HOUR, now + 400 * 24 * HOUR).sort((a, b) => (a.date + a.start).localeCompare(b.date + b.start)), can = P(who).kind === 'shifts'; if (!can) as = 'plan';
    dlg.innerHTML = `<form><h2>${list.length ? 'Check before adding' : 'Nothing to add'}</h2><p class="note">${esc(name)}. From last month to about a year ahead.</p>
    <label>Whose calendar is it?<select id="i-who"><option value="a" ${who === 'a' ? 'selected' : ''}>${esc(P('a').name)}</option><option value="b" ${who === 'b' ? 'selected' : ''}>${esc(P('b').name)}</option></select></label>
    ${can ? `<label>Add these as<select id="i-as"><option value="shift" ${as === 'shift' ? 'selected' : ''}>Work shifts</option><option value="plan" ${as === 'plan' ? 'selected' : ''}>Plans and appointments</option></select></label>` : ''}
    <ul class="list">${list.slice(0, 200).map(e => `<li>${nice(e.date, true)}${e.allday ? '' : ' ' + e.start + ' to ' + e.end}: <b>${esc(e.title)}</b></li>`).join('') || '<li>No dates in this range.</li>'}</ul>
    <div class="acts"><button type="button" id="i-no">Cancel</button>${list.length ? `<button class="main">Add ${list.length}</button>` : ''}</div></form>`;
    $('#i-who').onchange = e => { who = e.target.value; as = P(who).kind === 'shifts' ? 'shift' : 'plan'; show(); };
    if ($('#i-as')) $('#i-as').onchange = e => { as = e.target.value; show(); };
    $('#i-no').onclick = () => dlg.close();
    dlg.firstChild.onsubmit = x => { x.preventDefault(); const w = who; let evs = list, days = {};
      if (as === 'shift') { evs = [];
        for (const e of list) { const t = C.entry(e.title, P(w).types);
          if (days[e.date]) evs.push(e); // a second shift on one day
          else if (e.allday) for (let d = e.date; d <= e.endDate; d = C.addDays(d, 1)) days[d] = t && !t.unknown ? t : { c: e.title };
          else days[e.date] = { c: t && !t.unknown ? t.c : e.title, s: e.start, e: e.end }; } sw = w; }
      const rows = evs.map(({ id, ...e }) => [w + id, { ...e, who: w, kind: 'other', repeat: '', by: me, src: name }]);
      const oldE = rows.map(([id]) => [id, D.events[id] || null]), oldD = Object.fromEntries(Object.keys(days).map(d => [d, D.months[w + '_' + d.slice(0, 7)]?.days?.[d.slice(8)] || null]));
      dlg.close(); run((async () => { if (rows.length) await store.saveEvents(rows); if (Object.keys(days).length) await store.saveDays(w, days); toast(`Added ${list.length} from the calendar.`, async () => { await store.saveEvents(oldE); await store.saveDays(w, oldD); }); })()); };
  };
  show(); dlg.showModal();
}

/* ---------- taps ---------- */
const DO = {
  add() { const w = me, d = view === 'month' ? (month === C.wall(Date.now(), P(w).tz).date.slice(0, 7) ? C.wall(Date.now(), P(w).tz).date : month + '-01') : day; eventDlg(null, { who: w, date: d, endDate: d, start: '19:00', end: '21:00', tz: P(w).tz }); },
  doing() { const n = Date.now(); eventDlg(null, timed(n, n + HOUR, me, { head: 'What are you doing?', kind: 'other' })); },
  call(b) { const s = Math.max(Date.now(), +b.dataset.t); eventDlg(null, { ...timed(s, Math.min(+b.dataset.e, s + HOUR), me), who: 'ab', kind: 'call', title: 'Call', head: 'Plan a call' }); },
  types: typesDlg, reload: () => location.reload(),
  paste() { const t = $('#paste').value; if (t.trim()) rosterDlg([['', C.csvRows(t)]], 'Pasted text'); },
  saveset() { const p = { a: readPerson('a', P('a')), b: readPerson('b', P('b')) }, bad = checkMails(p); if (bad) { $('#serr').textContent = bad; return; }
    const patch = { people: p }; if (!store.demo) { patch.emails = [p.a.email, p.b.email].filter(Boolean);
      const o = me === 'a' ? 'b' : 'a'; if (p[o].email !== P(o).email) patch.joined = { ...D.space.joined, [o]: false }; } run(store.saveSpace(patch).then(() => toast('Settings saved.'))); },
  switch: () => { tz = null; store.switchMe(); }, empty: () => { store.reset(true); toast('Sample plans cleared.'); }, sample: () => store.reset(false),
  out: () => run(store.signOut()),
  in() { store.signIn().catch(e => { if (/popup-closed|cancelled/.test(e.code)) return; const el = $('#serr'); if (el) el.textContent = /popup-blocked/.test(e.code) ? 'Your browser blocked the Google window. Allow pop-ups for this page and try again.' : 'Google sign-in didn’t work here. If you opened this inside another app, open it in Safari or Chrome instead. (' + e.code + ')'; }); },
  create(b) { const base = newPeople(); base[st.slot || 'a'].email = st.email; const p = { a: readPerson('a', base.a), b: readPerson('b', base.b) }, bad = checkMails(p); if (bad) { $('#serr').textContent = bad; return; }
    b.disabled = true; store.create({ people: p, emails: [p.a.email, p.b.email].filter(Boolean), joined: { a: (st.slot || 'a') === 'a', b: st.slot === 'b' }, created: Date.now() }).catch(e => { b.disabled = false; $('#serr').textContent = 'Couldn’t create it. ' + (e.code || ''); }); }
};
document.addEventListener('click', e => {
  if (e.target.closest('dialog')) return;
  const b = e.target.closest('button'), d = b?.dataset;
  if (!b) { const l = e.target.closest('[data-lane]'); if (l && !e.target.closest('.event')) { const w = l.dataset.lane, h = Math.floor((e.clientY - l.getBoundingClientRect().top) / 38), s = C.toTs(day, '00:00', tz) + h * HOUR; eventDlg(null, timed(s, s + HOUR, w)); } return; }
  if (d.do) return DO[d.do](b);
  if (d.view) { view = d.view; if (view === 'now') day = C.wall(Date.now(), tz).date; draw(); window.scrollTo(0, 0); return; }
  if (d.ev) return eventDlg(d.ev);
  if (d.join) return run(store.join(...st.invites[+d.join]));
  if (d.tz) tz = d.tz; else if (d.day) { day = +d.day ? C.addDays(day, +d.day) : C.wall(Date.now(), tz).date; }
  else if (d.mon) month = +d.mon ? C.addMonths(month, +d.mon) : C.wall(Date.now(), P(me).tz).date.slice(0, 7);
  else if (d.open) { day = d.open; view = 'now'; draw(); $('.heads').previousElementSibling.scrollIntoView(); return; }
  else if (d.brush) brush = +d.brush; else if (d.sw) sw = d.sw;
  else if (d.paint) { const t = P(sw).types[Math.min(brush, P(sw).types.length - 1)], cur = D.months[sw + '_' + month]?.days?.[d.paint.slice(8)], v = t.s ? { c: t.name, s: t.s, e: t.e } : { c: t.name };
    const same = cur && cur.c === v.c && (cur.s || '') === (v.s || '') && (cur.e || '') === (v.e || ''); return run(store.saveDays(sw, { [d.paint]: same ? null : v })); }
  else return;
  draw();
});
main.addEventListener('change', e => {
  if (e.target.id === 'file' && e.target.files[0]) { const f = e.target.files[0]; e.target.value = ''; readFile(f); }
  if (/-kind$/.test(e.target.id)) $(`[data-office="${e.target.id[0]}"]`).hidden = e.target.value !== 'office';
  if (e.target.id === 'slot') { st.slot = e.target.value; draw(); }
});

/* ---------- start ---------- */
function onState(s) {
  const typing = st.state === 'ready' && s.state === 'ready' && (view === 'settings' || view === 'shifts' && $('#paste')?.value) && main.contains(document.activeElement) && /INPUT|SELECT|TEXTAREA/.test(document.activeElement.tagName);
  st = s; if (s.state === 'ready') { D = s.data; me = s.me; }
  if (typing) return; // don't wipe a form because the other person saved something
  const y = scrollY, act = document.activeElement?.dataset?.paint; draw(); window.scrollTo(0, y);
  if (act) $(`[data-paint="${act}"]`)?.focus({ preventScroll: true });
}
(async () => {
  const cfg = window.FIREBASE_CONFIG, emu = window.FIREBASE_EMULATOR;
  if (cfg) { try { await loadScript('vendor-fire.js'); store = window.Stores.Cloud(window.FB, cfg, emu); } catch (e) { console.error(e); st = { state: 'error', error: 'The page didn’t load fully. Check your connection.' }; return draw(); } }
  else store = window.Stores.Local(sample);
  if (emu) window.__store = store;
  store.start(onState);
})();
})();
