// Coordinates rounded from the Canadian Geographical Names Database (see README).
export const spots = [
  { name: 'Signal Hill', lat: 47.5721, lon: -52.6804, id: 'AATEW' },
  { name: 'Cape Spear', lat: 47.5239, lon: -52.6202, id: 'AAYZY' },
  { name: 'Witless Bay', lat: 47.2827, lon: -52.8221, id: 'AAXRG' },
  { name: 'Ferryland', lat: 47.0302, lon: -52.9056, id: 'AAGUG' },
  { name: 'Cape Race', lat: 46.6592, lon: -53.0739, id: 'AARVY' },
  { name: 'Cape St. Mary’s', lat: 46.8211, lon: -54.1978, id: 'AAWGD' },
  { name: 'Bay Roberts', lat: 47.5827, lon: -53.2933, id: 'ABAUE' }
];

export const zone = 'America/St_Johns';
export const minDate = '2020-01-01';
export const maxDate = '2099-12-31';
export const minute = 60_000;
const day = minute * 1440;
const localDate = new Intl.DateTimeFormat('sv-SE', { timeZone: zone, dateStyle: 'short' });
const localTime = new Intl.DateTimeFormat('en-GB', { timeZone: zone, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
export const isoDay = ms => localDate.format(ms);
export const dayStart = date => Date.parse(date + 'T00:00:00Z');
export const addDays = (date, count) => new Date(dayStart(date) + count * day).toISOString().slice(0,10);
export const validDate = date => /^\d{4}-\d\d-\d\d$/.test(date) && date >= minDate && date <= maxDate &&
  Number.isFinite(dayStart(date)) && addDays(date, 0) === date;

export function clockMinute(ms) {
  const [hour, min] = localTime.format(ms).split(':').map(Number);
  return hour * 60 + min;
}

// USNO approximate solar coordinates. Intermediate angular values are radians.
// The equation of time is apparent minus mean solar time, in minutes.
const rad = Math.PI / 180;
const j2000 = Date.UTC(2000,0,1,12);
function solar(ms) {
  const d = (ms - j2000) / day;
  const anomaly = (357.529 + 0.98560028 * d) * rad;
  const mean = (280.459 + 0.98564736 * d) % 360;
  const longitude = (mean + 1.915 * Math.sin(anomaly) + 0.020 * Math.sin(2 * anomaly)) * rad;
  const e = (23.439 - 0.00000036 * d) * rad;
  const ra = Math.atan2(Math.cos(e) * Math.sin(longitude), Math.cos(longitude)) / rad;
  return {
    equation: ((mean - ra + 540) % 360 - 180) * 4,
    dec: Math.asin(Math.sin(e) * Math.sin(longitude))
  };
}

// The seven supported locations have two crossings per day at all three altitudes.
// Re-evaluate declination and the equation of time at the estimated crossing.
export function almanac(date, spot) {
  if (!validDate(date) || !spots.includes(spot)) throw new RangeError('Unsupported day or location');
  const midnight = dayStart(date);
  const noon = midnight + (720 - 4 * spot.lon) * minute;
  const phi = spot.lat * rad;
  function crossing(side, angle = 0) {
    let t = noon;
    let dec;
    for (let i = 0; i < 3; i++) {
      const sun = solar(t);
      dec = sun.dec;
      const cosH = (Math.sin(angle * rad) - Math.sin(phi) * Math.sin(dec)) /
                   (Math.cos(phi) * Math.cos(dec));
      const ha = side * Math.acos(cosH) / rad;
      t = noon + (4 * ha - sun.equation) * minute;
    }
    const az = Math.acos((Math.sin(dec) - Math.sin(phi) * Math.sin(angle * rad)) /
                         (Math.cos(phi) * Math.cos(angle * rad))) / rad;
    return { raw: t, time: Math.round(t / minute) * minute, azimuth: Math.round(side < 0 ? az : 360 - az) };
  }
  const rise = crossing(-1,-50/60);
  const set = crossing(1,-50/60);
  const morning = crossing(-1,6);
  const evening = crossing(1,6);
  const transit = crossing(0).time;
  return {
    date, spot, dawn: crossing(-1,-6).time, rise: rise.time, riseAz: rise.azimuth,
    morningEnd: morning.time, noon: transit, eveningStart: evening.time,
    exact: { rise: rise.raw, morningEnd: morning.raw, eveningStart: evening.raw, set: set.raw },
    set: set.time, setAz: set.azimuth, dusk: crossing(1,-6).time,
    length: (set.time - rise.time) / minute,
    // NL changes clocks before daylight. Use the offset at transit for daylight
    // times, including on days when local midnight had a different offset.
    base: transit - clockMinute(transit) * minute
  };
}

export const modes = { daylight: 'Daylight', am: 'Morning gold', pm: 'Evening gold' };
export function windowFor(sun, mode) {
  if (mode === 'am') return [sun.rise, sun.morningEnd];
  if (mode === 'pm') return [sun.eveningStart, sun.set];
  if (mode === 'daylight') return [sun.rise, sun.set];
  throw new RangeError('Unknown light option');
}

export function session(sun, { after, duration, mode }, now) {
  // Calendar events contain only complete minutes within the physical window.
  const [start,end] = windowFor(sun.exact, mode);
  const from = Math.ceil(Math.max(start, sun.base + after * minute, now) / minute) * minute;
  const until = from + duration * minute;
  return until <= Math.floor(end / minute) * minute ? { sun, mode, from, until } : null;
}

export function searchSpan(date,now) {
  const today = isoDay(now);
  const first = date < today ? today : date;
  const limit = addDays(first,365);
  return { first, last: limit > maxDate ? maxDate : limit };
}

export function findSession(date, spot, plan, now) {
  if (!validDate(date) || !Number.isInteger(plan.after) || plan.after < 0 || plan.after > 1439 ||
      !Number.isInteger(plan.duration) || plan.duration <= 0 || plan.duration > 1440 ||
      !Number.isFinite(now)) throw new RangeError('Invalid search');
  const {first,last} = searchSpan(date,now);
  for (let key = first; key <= last; key = addDays(key,1)) {
    const fit = session(almanac(key,spot),plan,now);
    if (fit) return fit;
  }
  return null;
}

function stamp(ms) {
  return new Date(ms).toISOString().replace(/[-:]/g,'').replace(/\.\d+Z$/,'Z');
}

// All fields come from the closed spot and light lists. Include a stable UID so
// exporting the same outing again doesn't invent a new event identity.
export function calendar({sun,mode,from,until}, now) {
  const id = [sun.spot.id,mode,stamp(from),(until-from)/minute].join('-');
  return [
    'BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Daymark//Avalon light planner//EN',
    'CALSCALE:GREGORIAN','BEGIN:VEVENT','UID:' + id + '@elliottbarnes.ca',
    'DTSTAMP:' + stamp(now), 'DTSTART:' + stamp(from), 'DTEND:' + stamp(until),
    'SUMMARY:' + (mode === 'daylight' ? 'Daylight outing' : modes[mode]) + ' at ' + sun.spot.name,
    'LOCATION:' + sun.spot.name + '\\, Newfoundland and Labrador',
    'DESCRIPTION:Estimated clear-horizon times from Daymark.',
    'END:VEVENT','END:VCALENDAR',''
  ].join('\r\n');
}

// Monthly files store local minutes under fixed CGNDB IDs in spot order.
// Pin this range to the release so builds never depend on the machine clock.
export const archiveStart = '2026-12';
export const archiveMonths = 12;
export function archived(date) {
  const index = month => Number(month.slice(0,4)) * 12 + Number(month.slice(5,7));
  const delta = index(date) - index(archiveStart);
  return delta >= 0 && delta < archiveMonths;
}

export function compactDay(date) {
  return spots.map(spot => {
    const sun = almanac(date,spot);
    return [sun.rise,sun.morningEnd,sun.eveningStart,sun.set].map(clockMinute);
  });
}

const two = n => String(n).padStart(2,'0');
const wallTime = n => two(Math.floor(n/60)) + ':' + two(n%60);
function expandDay(date,day) {
  if (!Array.isArray(day) || day.length !== spots.length) throw new RangeError('Expected seven places');
  const rows = spots.map(({id,name},i) => {
    const t = day[i];
    if (!Array.isArray(t) || t.length !== 4 ||
        !t.every((n,j) => Number.isInteger(n) && n >= 0 && n < 1440 && (!j || t[j-1] < n))) {
      throw new RangeError('Invalid solar times');
    }
    const [sunrise,morningEnd,eveningStart,sunset] = t.map(wallTime);
    return { id,name,sunrise,morningEnd,eveningStart,sunset,daylightMinutes:t[3]-t[0] };
  });
  rows.sort((a,b) => b.sunset.localeCompare(a.sunset) || a.sunrise.localeCompare(b.sunrise));
  return { date, timeZone:zone, spots:rows };
}

export function compareSpots(date) {
  return expandDay(date,compactDay(date));
}

function readMonth(date,record) {
  if (record?.month !== date.slice(0,7) || !Array.isArray(record.ids) ||
      record.ids.length !== spots.length || !spots.every((s,i) => record.ids[i] === s.id) ||
      !Array.isArray(record.days)) throw new RangeError('Wrong archive');
  return expandDay(date,record.days[Number(date.slice(8)) - 1]);
}

// Accept only complete reports for the requested day and known locations.
// A stale or unavailable endpoint should never prevent planning locally.
function validReport(report,date) {
  if (report?.date !== date || report.timeZone !== zone || !Array.isArray(report.spots) ||
      report.spots.length !== spots.length) return false;
  const unseen = new Map(spots.map(s => [s.id,s.name]));
  const toMinute = s => Number(s.slice(0,2)) * 60 + Number(s.slice(3));
  return report.spots.every((s,i) => {
    if (!s || !unseen.has(s.id) || unseen.get(s.id) !== s.name) return false;
    unseen.delete(s.id);
    const times = [s.sunrise,s.morningEnd,s.eveningStart,s.sunset];
    if (!times.every(t => typeof t === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(t))) return false;
    return times.every((t,j) => j === 0 || times[j-1] < t) &&
      toMinute(s.sunset) - toMinute(s.sunrise) === s.daylightMinutes &&
      (i === 0 || report.spots[i-1].sunset >= s.sunset);
  });
}

export async function comparisonFor(date,{ dynamic = false, request }) {
  if (!validDate(date)) throw new RangeError('Unsupported day');
  if (request && (dynamic || archived(date))) {
    try {
      const result = await request(dynamic ? '/api/daylight?date=' + date :
        './api/daylight/' + date.slice(0,7) + '.json');
      const data = dynamic ? result : readMonth(date,result);
      if (validReport(data,date)) return { data, source:dynamic ? 'server' : 'archive' };
    } catch {
      // The same bounded calculation works offline once the site has loaded.
    }
  }
  return { data:compareSpots(date), source:'local' };
}
