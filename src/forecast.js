// A place's weather from Open-Meteo (no key; through atmos.fetch, only the
// hosts in extension.json): what to ask for, and the answers checked and
// kept as plain numbers, every time in ms. What comes from the network is
// never trusted: a value that isn't a finite number is null, an array
// that's too long is cut, words are cleaned.
//
//   forecastUrl(lat, lon) / searchUrl(query)
//   forecastFrom(answer) → { timezone, utcOffset, elevation, current, hourly, daily } | null
//   placesFrom(answer) → [{ id, name, sub, country, lat, lon }]

export const FORECAST_URL = 'https://api.open-meteo.com/v1/forecast';
export const SEARCH_URL = 'https://geocoding-api.open-meteo.com/v1/search';
export const DAYS = 10;

// What's asked for, and what each is kept as.
const CURRENT = { temperature_2m: 'temperature', is_day: 'isDay', weather_code: 'code' };
const HOURLY = { temperature_2m: 'temperature', weather_code: 'code' };
const DAILY = { weather_code: 'code', temperature_2m_max: 'max', temperature_2m_min: 'min', sunrise: 'sunrise', sunset: 'sunset' };
// Daily times that are moments (seconds, as asked), not amounts.
const MOMENTS = new Set(['sunrise', 'sunset']);

const coordinate = value => Number(value).toFixed(4);

/** The forecast for a point: now, every hour from yesterday on, and each of DAYS days, in the place's own days. */
export function forecastUrl(lat, lon) {
  const query = new URLSearchParams({
    latitude: coordinate(lat), longitude: coordinate(lon), timezone: 'auto', timeformat: 'unixtime',
    forecast_days: String(DAYS), past_days: '1',
    current: Object.keys(CURRENT).join(','), hourly: Object.keys(HOURLY).join(','), daily: Object.keys(DAILY).join(','),
  });
  return `${FORECAST_URL}?${query}`;
}

/** Places called something (a few letters will do). */
export function searchUrl(query, language = 'en') {
  const lang = /^[a-z]{2}$/.test(language) ? language : 'en';
  return `${SEARCH_URL}?name=${encodeURIComponent(String(query).trim().slice(0, 60))}&count=8&language=${lang}&format=json`;
}

const text = (value, max) => (typeof value === 'string'
  ? value.replace(/[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]/gu, ' ').replace(/\s+/g, ' ').trim().slice(0, max)
  : '');
const num = value => (typeof value === 'number' && Number.isFinite(value) ? value : null);
/** Seconds to ms. */
const ms = value => (num(value) === null ? null : value * 1000);

/** Each field asked for, as an array of numbers (or null) as long as `time`. */
function series(block, fields, length, moments = new Set()) {
  const out = {};
  for (const [from, to] of Object.entries(fields)) {
    const values = Array.isArray(block?.[from]) ? block[from] : [];
    out[to] = Array.from({ length }, (_, i) => (moments.has(to) ? ms(values[i]) : num(values[i])));
  }
  return out;
}

/** Open-Meteo's forecast, checked: null if it isn't one. */
export function forecastFrom(answer) {
  if (!answer || typeof answer !== 'object' || !answer.current || !Array.isArray(answer.hourly?.time) || !Array.isArray(answer.daily?.time)) return null;
  const hourTimes = answer.hourly.time.slice(0, 24 * (DAYS + 2)).map(ms);
  const dayTimes = answer.daily.time.slice(0, DAYS + 2).map(ms);
  if (!hourTimes.length || !dayTimes.length || hourTimes.some(t => t === null) || dayTimes.some(t => t === null)) return null;
  const current = { time: ms(answer.current.time) };
  for (const [from, to] of Object.entries(CURRENT)) current[to] = num(answer.current[from]);
  if (current.time === null || current.temperature === null) return null;
  current.isDay = current.isDay !== 0;
  const timezone = text(answer.timezone, 64);
  return {
    timezone: /^[A-Za-z_]+(?:\/[A-Za-z0-9_+-]+)*$/.test(timezone) ? timezone : null,
    utcOffset: num(answer.utc_offset_seconds) ?? 0,
    elevation: num(answer.elevation),
    current,
    hourly: { time: hourTimes, ...series(answer.hourly, HOURLY, hourTimes.length) },
    daily: { time: dayTimes, ...series(answer.daily, DAILY, dayTimes.length, MOMENTS) },
  };
}

/** Open-Meteo's places for a search: [{ id, name, sub, country, lat, lon }], eight at most. */
export function placesFrom(answer) {
  const results = Array.isArray(answer?.results) ? answer.results : [];
  return results.slice(0, 8).map(place => ({
    id: Number.isSafeInteger(place?.id) ? `om${place.id}` : null,
    name: text(place?.name, 80),
    sub: [text(place?.admin1, 60), text(place?.country, 60)].filter(Boolean).join(', '),
    country: text(place?.country_code, 2).toUpperCase(),
    lat: num(place?.latitude),
    lon: num(place?.longitude),
  })).filter(place => place.name && validPoint(place.lat, place.lon)).map(place => ({ ...place, id: place.id || pointId(place.lat, place.lon) }));
}

export const validPoint = (lat, lon) => Number.isFinite(lat) && Number.isFinite(lon) && lat >= -90 && lat <= 90 && lon >= -180 && lon <= 180;
/** A place's id from where it is, for one without Open-Meteo's. */
export const pointId = (lat, lon) => `at${lat.toFixed(3)},${lon.toFixed(3)}`;

/** The hour in `hourly` that `time` is in (its index), or -1. */
export function hourAt(hourly, time) {
  const times = hourly?.time || [];
  for (let i = times.length - 1; i >= 0; i--) if (times[i] <= time) return time - times[i] < 3600_000 ? i : -1;
  return -1;
}

/** The day in `daily` that `time` is in (its index), or -1. */
export function dayAt(daily, time) {
  const times = daily?.time || [];
  for (let i = times.length - 1; i >= 0; i--) if (times[i] <= time) return time - times[i] < 26 * 3600_000 ? i : -1;
  return -1;
}
