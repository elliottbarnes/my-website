import {
  addDays, almanac, archived, calendar, clockMinute, comparisonFor, findSession, isoDay, maxDate, minDate,
  minute, modes, searchSpan, spots, validDate, windowFor, zone
} from './solar.js';

const byId = id => document.getElementById(id);
const text = (id, value) => { byId(id).textContent = value; };
const format = options => new Intl.DateTimeFormat('en-US', { ...options, timeZone: zone });
const fullDay = format({ weekday:'short', month:'short', day:'numeric', year:'numeric' });
const shortDay = format({ weekday:'short', day:'numeric', month:'short' });
const time = format({ hour:'numeric', minute:'2-digit', hour12:true });
const zoneName = sun => {
  const offset = (Date.parse(sun.date + 'T00:00:00Z') - sun.base) / minute;
  if (offset === -210) return 'NST';
  if (offset === -150) return 'NDT';
  return format({timeZoneName:'short'}).formatToParts(sun.noon).find(p => p.type === 'timeZoneName').value;
};
const clock = ms => time.format(ms).toLowerCase().replace(/\s+/g,' ');
const duration = mins => Math.floor(mins/60) + 'h ' + (mins % 60) + 'm';
const range = (from,until) => {
  const [a,ap] = clock(from).split(' ');
  const [b,bp] = clock(until).split(' ');
  return a + (ap === bp ? '' : ' ' + ap) + '–' + b + ' ' + bp;
};
const bearings = ['N','NNE','NE','ENE','E','ESE','SE','SSE','S','SSW','SW','WSW','W','WNW','NW','NNW'];
const bearing = degrees => degrees + '° ' + bearings[Math.round(degrees / 22.5) % 16];
const screen = document.querySelector('.scene');
const prefersDark = matchMedia('(prefers-color-scheme: dark)');
function theme(dark) {
  document.documentElement.classList.toggle('dark',dark);
  byId('theme').setAttribute('aria-label',dark ? 'Use light theme' : 'Use dark theme');
}
theme(prefersDark.matches);
prefersDark.addEventListener('change',event => theme(event.matches));
byId('theme').addEventListener('click',() => theme(!document.documentElement.classList.contains('dark')));

let date = isoDay(Date.now());
let spot = spots[0];
let period = 'pm';
let sun = almanac(date,spot);
const dateInput = byId('day');
const after = byId('after');
const mode = byId('mode');
let planned;
const startTimes = { daylight:'17:00', am:'04:00', pm:'12:00' };
for (const place of spots) byId('spot').add(new Option(place.name,place.id));
byId('spot').value = spot.id;
mode.value = 'daylight';
after.value = startTimes.daylight;

function light() {
  const am = period === 'am';
  screen.dataset.light = period;
  byId('morning').setAttribute('aria-pressed',String(am));
  byId('evening').setAttribute('aria-pressed',String(!am));
  text('period', am ? 'Morning golden hour' : 'Evening golden hour');
  const interval = range(...windowFor(sun,period));
  const suffix = document.createElement('small');
  suffix.textContent = interval.slice(-3);
  byId('gold').replaceChildren(interval.slice(0,-3),suffix);
  text('bearing',am ?
    'Sunrise at ' + bearing(sun.riseAz) + '  ·  Dawn ' + clock(sun.dawn) :
    'Sunset at ' + bearing(sun.setAz) + '  ·  Dusk ' + clock(sun.dusk));
}

function weekBar(day) {
  const shape = name => document.createElementNS('http://www.w3.org/2000/svg',name);
  const svg = shape('svg');
  svg.setAttribute('viewBox','0 0 1440 10');
  svg.setAttribute('preserveAspectRatio','none');
  svg.setAttribute('aria-hidden','true');
  const block = (x,width,css) => {
    const box = shape('rect');
    box.setAttribute('x',String(x));
    box.setAttribute('width',String(width));
    box.setAttribute('height','10');
    box.setAttribute('class',css);
    svg.append(box);
  };
  block(0,1440,'track');
  block(clockMinute(day.rise),day.length,'daytime');
  for (const side of ['am','pm']) {
    const [start,end] = windowFor(day,side);
    block(clockMinute(start),(end-start)/minute,'golden');
  }
  return svg;
}

function week() {
  const rows = byId('week-rows');
  rows.replaceChildren();
  const descriptions = byId('week-info');
  descriptions.replaceChildren();
  let last = sun;
  let count = 0;
  for (let i = 0; i < 7; i++) {
    const key = addDays(date,i);
    if (key > maxDate) break;
    const item = i ? almanac(key,spot) : sun;
    last = item;
    count++;
    const row = document.createElement('button');
    row.type = 'button';
    row.className = 'week-row';
    if (!i) row.setAttribute('aria-current','date');
    const label = document.createElement('strong');
    const rise = document.createElement('span');
    const set = document.createElement('span');
    label.textContent = shortDay.format(item.noon).replace(',','');
    rise.textContent = clock(item.rise);
    set.textContent = clock(item.set);
    const info = document.createElement('p');
    info.id = 'light-' + i;
    info.textContent = zoneName(item) + ', ' + duration(item.length) + ' of daylight. Morning gold ' +
      range(item.rise,item.morningEnd) + '. Evening gold ' + range(item.eveningStart,item.set) + '.';
    descriptions.append(info);
    row.setAttribute('aria-describedby', info.id);
    row.append(label,rise,weekBar(item),set);
    row.addEventListener('click',() => choose(key,true));
    rows.append(row);
  }
  const change = last.length - sun.length;
  text('change',count === 7 ? (change === 0 ? 'Same daylight by day 7' :
    Math.abs(change) + ' min ' + (change > 0 ? 'more' : 'less') + ' by day 7') : 'Last supported date · Dec 31, 2099');
}

function plan(now = Date.now()) {
  const minutes = after.valueAsNumber / minute;
  const kind = mode.value;
  const len = Number(byId('duration').value);
  const ready = after.validity.valid && Number.isInteger(minutes);
  planned = ready ? findSession(date,spot,{ mode:kind, after:minutes, duration:len },now) : null;
  byId('save').disabled = !planned;
  byId('jump').hidden = !planned || planned.sun.date === date;
  if (planned) {
    const { from,until,sun:day } = planned;
    text('match-label',fullDay.format(day.noon) + ' · ' + zoneName(day));
    text('match',range(from,until));
    const gap = (day.set - until) / minute;
    const left = !gap ? 'Finish at sunset.' : (gap < 60 ? gap + ' min' : duration(gap)) + ' of daylight left after.';
    text('hint',day.date === date ? left : 'First fit from ' + shortDay.format(date < isoDay(now) ? now : sun.noon) + '. ' + left);
  } else {
    text('match-label',modes[kind]);
    text('match',ready ? 'No full window' : 'Set a start time');
    const span = searchSpan(date,now);
    const limit = span.first > span.last ? 'Dates after 2099 are outside the supported range.' :
      'Checked through ' + fullDay.format(almanac(span.last,spot).noon) + '. Try an earlier start or a shorter outing.';
    text('hint',ready ? limit : 'Enter a local time in hours and minutes.');
  }
}

const compare = byId('compare');
const comparison = byId('comparison');
const dynamic = document.querySelector('main').dataset.source === 'server';
let pending;

function resetComparison() {
  pending?.abort();
  pending = undefined;
  comparison.hidden = true;
  compare.setAttribute('aria-expanded','false');
  text('compare','Compare spots');
  text('report-status','');
  text('privacy', 'Compare seven spots by sunset. ' + (dynamic ? 'Only the date goes to the server.' :
    archived(date) ? 'Only the month goes to the server.' : 'Calculated on this device.'));
}

function displayComparison(data,source) {
  const messages = { archive:'From the monthly almanac.', server:'From the Daymark API.', local:'Calculated on this device.' };
  const first = data.spots[0];
  const asClock = value => {
    const [hour,min] = value.split(':').map(Number);
    return clock(sun.base + (hour * 60 + min) * minute);
  };
  text('report-status',first.name + ' has the latest sunset at ' + asClock(first.sunset) + '. ' + messages[source]);
  text('caption',fullDay.format(sun.noon) + ' · ' + zoneName(sun) + ' · Latest sunset first');
  const body = byId('spots');
  body.replaceChildren();
  for (const place of data.spots) {
    const row = body.insertRow();
    const label = document.createElement('th');
    label.scope = 'row';
    const open = document.createElement('button');
    open.type = 'button';
    open.textContent = place.name;
    open.addEventListener('click',() => {
      spot = spots.find(s => s.id === place.id);
      byId('spot').value = place.id;
      choose(date,true);
      byId('spot').focus({preventScroll:true});
    });
    label.append(open);
    row.append(label);
    for (const key of ['sunrise','morningEnd','eveningStart','sunset']) {
      const cell = row.insertCell();
      cell.textContent = asClock(place[key]);
      if (key === 'morningEnd' || key === 'eveningStart') cell.className = 'extra';
    }
    const total = row.insertCell();
    total.textContent = duration(place.daylightMinutes);
    total.className = 'wide';
  }
  comparison.hidden = false;
  compare.setAttribute('aria-expanded','true');
  text('compare','Hide comparison');
}

compare.addEventListener('click',async () => {
  if (pending || !comparison.hidden) {
    resetComparison();
    return;
  }
  const control = new AbortController();
  pending = control;
  text('report-status','Comparing sunset times…');
  text('compare','Cancel');
  const timeout = setTimeout(() => control.abort(),4000);
  const request = async path => {
    const res = await fetch(path,{
      signal:control.signal, credentials:'omit', mode:'same-origin', redirect:'error', referrerPolicy:'no-referrer'
    });
    if (!res.ok || !/^application\/json\b/i.test(res.headers.get('Content-Type') ?? '')) {
      throw new Error('Daylight data unavailable');
    }
    return res.json();
  };
  const result = await comparisonFor(date,{ dynamic, request });
  clearTimeout(timeout);
  if (pending !== control) return;
  pending = undefined;
  displayComparison(result.data,result.source);
});

function choose(key,focus = false) {
  if (!validDate(key)) {
    dateInput.value = date;
    return;
  }
  date = key;
  resetComparison();
  text('spot-name',spot.name);
  dateInput.value = date;
  sun = almanac(date,spot);
  byId('prev').disabled = date === minDate;
  byId('next').disabled = date === maxDate;
  text('day-label',fullDay.format(sun.noon));
  for (const name of ['rise','noon','set']) text(name,clock(sun[name]));
  text('length',duration(sun.length));
  text('zone','· ' + zoneName(sun));
  text('coords',spot.name + ' · ' + spot.lat + '° N, ' + -spot.lon + '° W. All times follow the Newfoundland clock, including daylight saving time.');
  light();
  week();
  plan();
  if (focus) {
    dateInput.focus({preventScroll:true});
    document.querySelector('.controls').scrollIntoView({block:'start'});
  }
}

byId('morning').addEventListener('click',() => { period = 'am'; light(); });
byId('evening').addEventListener('click',() => { period = 'pm'; light(); });
byId('spot').addEventListener('change',event => {
  spot = spots.find(p => p.id === event.target.value) ?? spot;
  choose(date);
});
byId('prev').addEventListener('click',() => choose(addDays(date,-1)));
byId('next').addEventListener('click',() => choose(addDays(date,1)));
byId('today').addEventListener('click',() => choose(isoDay(Date.now())));
dateInput.addEventListener('change',() => choose(dateInput.value));
dateInput.addEventListener('blur',() => { dateInput.value = date; });
mode.addEventListener('change',() => {
  after.value = startTimes[mode.value];
  if (mode.value !== 'daylight') {
    period = mode.value;
    light();
  }
  plan();
});
after.addEventListener('input',() => {
  if (after.validity.valid) startTimes[mode.value] = after.value;
  plan();
});
byId('duration').addEventListener('change',() => plan());
byId('jump').addEventListener('click',() => { if (planned) choose(planned.sun.date,true); });

byId('save').addEventListener('click',() => {
  const now = Date.now();
  if (!planned) return;
  if (planned.from < now) {
    plan(now);
    text('hint','That start has passed. Check the new time before saving.');
    return;
  }
  const url = URL.createObjectURL(new Blob([calendar(planned,now)],{type:'text/calendar;charset=utf-8'}));
  const anchor = document.createElement('a');
  anchor.download = 'daymark-' + planned.sun.date + '.ics';
  anchor.href = url;
  document.body.append(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url),30_000);
});
document.addEventListener('visibilitychange',() => { if (!document.hidden) plan(); });
choose(date);
document.querySelector('main').hidden = false;
