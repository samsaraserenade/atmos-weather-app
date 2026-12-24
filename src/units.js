// Temperatures and times as you read them: your units (chosen, or your
// region's), days in the place's own time zone. Temperatures come in as °C.

export const UNIT_CHOICES = Object.freeze({
  temperature: [['c', '°C'], ['f', '°F']],
  clock: [['24', '24-hour'], ['12', '12-hour']],
});

/** The units where you are (from the language Atmos runs in). */
export function regionUnits(locale = 'en') {
  const region = (() => { try { return new Intl.Locale(locale).maximize().region || ''; } catch { return ''; } })();
  const twelve = (() => { try { return new Intl.DateTimeFormat(locale, { hour: 'numeric' }).resolvedOptions().hour12 === true; } catch { return false; } })();
  return { temperature: ['US', 'LR', 'MM'].includes(region) ? 'f' : 'c', clock: twelve ? '12' : '24' };
}

/** Saved units, checked; what's missing or wrong is the region's. */
export function unitsOf(saved, locale) {
  const fallback = regionUnits(locale);
  const out = {};
  for (const [key, choices] of Object.entries(UNIT_CHOICES)) out[key] = choices.some(([id]) => id === saved?.[key]) ? saved[key] : fallback[key];
  return out;
}

const ok = value => typeof value === 'number' && Number.isFinite(value);
const DASH = '–';

export const toTemperature = (c, units) => (units.temperature === 'f' ? c * 9 / 5 + 32 : c);
/** 14°, rounded; the unit only when asked (`unit`). */
export function temperature(c, units, { unit = false } = {}) {
  if (!ok(c)) return DASH;
  const value = Math.round(toTemperature(c, units));
  return `${Object.is(value, -0) ? 0 : value}°${unit ? (units.temperature === 'f' ? 'F' : 'C') : ''}`;
}

// ── Times, in the place's time zone ──

const formats = new Map();
function format(timezone, options, locale) {
  const key = `${timezone}|${locale}|${JSON.stringify(options)}`;
  if (!formats.has(key)) {
    let made;
    try { made = new Intl.DateTimeFormat(locale, { ...options, timeZone: timezone || undefined }); } catch { made = new Intl.DateTimeFormat(locale, options); }
    formats.set(key, made);
  }
  return formats.get(key);
}

/** Mon, Tue… (the day starting at `time` in the place's zone). */
export const weekday = (time, { timezone, locale = 'en' }, style = 'short') => format(timezone, { weekday: style }, locale).format(time);
/** Today, Tomorrow or the weekday, for the `index`th of the forecast's days (`today`: today's index). */
export function dayName(index, today, time, zone) {
  if (index === today) return 'Today';
  if (index === today + 1) return 'Tomorrow';
  if (index === today - 1) return 'Yesterday';
  return weekday(time, zone);
}

/** In 3 h, in 25 min, 2 h ago. */
export function relative(time, now = Date.now()) {
  if (!ok(time)) return DASH;
  const minutes = Math.round((time - now) / 60000);
  const size = Math.abs(minutes);
  const words = size < 1 ? 'now' : size < 60 ? `${size} min` : size < 48 * 60 ? `${Math.round(size / 60)} h` : `${Math.round(size / 1440)} days`;
  if (words === 'now') return 'just now';
  return minutes > 0 ? `in ${words}` : `${words} ago`;
}
