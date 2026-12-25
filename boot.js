// Weather's background frame, alive all session: it keeps each place's
// forecast fresh (your location, as Atmos has it, and the places you
// added) from Open-Meteo, a quarter of an hour at a time, in atmos.state,
// where the app reads it. A place added, or your
// location changed, is fetched at once. Trouble reaching Open-Meteo keeps
// what it had and tries again, a little later each time.
//
// For the app: refresh(key, force) and search(query) through atmos.call().
// rev/weather says the weather now, yours or anywhere's.
import atmos from 'atmos-sdk';
import { condition } from './src/conditions.js';
import { forecastUrl, searchUrl, forecastFrom, placesFrom, dayAt } from './src/forecast.js';
import { HERE, homeKey, keptFor, placeFor, placesOf, shownKey } from './src/settings.js';
import { slotFor } from './src/slot.js';
import { unitsOf, temperature } from './src/units.js';

const FRESH_MS = 15 * 60_000;
const RETRY_MS = [60_000, 3 * 60_000, 10 * 60_000, 30 * 60_000];

let state = await atmos.state.get();
let here = await atmos.location.get().catch(() => null);
const fetching = new Map(); // key -> promise
const failures = new Map(); // key -> how many times in a row

async function json(url) {
  const response = await atmos.fetch(url, { signal: atmos.lifecycle.signal });
  if (!response.ok) throw new Error(`Open-Meteo answered ${response.status}`);
  return response.json();
}

/** Whether what's kept for a place is for where it is now (your location moves; a place doesn't). */
const samePlace = (kept, place) => kept && Math.abs(kept.lat - place.lat) < 1e-3 && Math.abs(kept.lon - place.lon) < 1e-3;

/** A place's forecast fetched (unless what's kept is fresh, or `force`), and kept. Resolves with what's kept. */
function refresh(key, force = false) {
  const place = placeFor(key, state, here);
  if (!place) return Promise.resolve(null);
  const kept = keptFor(state, place.key);
  const fresh = samePlace(kept, place) && Date.now() - (kept.at || 0) < FRESH_MS;
  if (fresh && !force) return Promise.resolve(kept);
  if (fetching.has(place.key)) return fetching.get(place.key);
  const job = (async () => {
    let entry;
    try {
      const checked = forecastFrom(await json(forecastUrl(place.lat, place.lon)));
      if (!checked) throw new Error('Open-Meteo’s answer wasn’t a forecast');
      entry = { at: Date.now(), lat: place.lat, lon: place.lon, label: place.name, forecast: checked, error: null, failedAt: null };
      failures.delete(place.key);
    } catch (error) {
      if (atmos.lifecycle.signal.aborted) return kept;
      failures.set(place.key, (failures.get(place.key) || 0) + 1);
      const message = error?.name === 'TypeError' ? 'Can’t reach Open-Meteo' : String(error?.message || error).slice(0, 120);
      // What it had stays (for where it was); the error is said beside it.
      entry = { ...(samePlace(kept, place) ? kept : { at: 0, lat: place.lat, lon: place.lon, label: place.name, forecast: null }), error: message, failedAt: Date.now() };
    } finally {
      fetching.delete(place.key);
    }
    await atmos.state.update({ [`forecast:${place.key}`]: entry });
    state = { ...state, [`forecast:${place.key}`]: entry };
    return entry;
  })();
  fetching.set(place.key, job);
  return job;
}

/** Every place's, when it's due: stale, or (after trouble) its retry come. Forecasts of places gone, dropped. */
async function tick() {
  const keys = [...(here ? [HERE] : []), ...placesOf(state).map(place => place.id)];
  for (const key of keys) {
    const kept = keptFor(state, key);
    const tries = failures.get(key) || 0;
    if (tries && kept?.failedAt && Date.now() - kept.failedAt < RETRY_MS[Math.min(tries, RETRY_MS.length) - 1]) continue;
    await refresh(key).catch(error => console.warn('[weather] refresh:', error?.message));
  }
  const gone = Object.keys(state).filter(name => name.startsWith('forecast:') && state[name] && !keys.includes(name.slice(9)));
  if (gone.length) await atmos.state.update(Object.fromEntries(gone.map(name => [name, null])));
}

/** The taskbar's slot (once it's turned on in Settings): the place the app shows, as it is now. */
function showSlot() {
  const place = placeFor(shownKey(state, here), state, here);
  void atmos.taskbar.set(place && slotFor(keptFor(state, place.key), { place, units: unitsOf(state.units, navigator.language || 'en') })).catch(() => {});
}

let ticking = null;
const soon = () => { showSlot(); ticking ??= tick().finally(() => { ticking = null; showSlot(); }); };

// Places added or removed in the app: fetched (or dropped) at once.
atmos.state.onChange(next => {
  const before = JSON.stringify(placesOf(state));
  state = next || {};
  if (JSON.stringify(placesOf(state)) !== before) soon();
  else showSlot();
});
// Your location changed in Atmos: its weather fetched again.
atmos.location.onChange(next => { here = next; soon(); });
atmos.lifecycle.setInterval(soon, 60_000);
soon();

const SELF = `plugin:${atmos.extension.id}`;
/** Who may use a method: Weather's own frames. */
function own(caller) {
  if (caller && caller !== SELF) throw new Error('That is Weather’s own');
}

atmos.expose({
  /** A place's forecast, fetched if it's stale (`force`: whatever). */
  refresh(key = 'home', force = false) {
    own(this?.caller);
    return refresh(String(key), force === true);
  },
  /** Places called something: [{ id, name, sub, country, lat, lon }]. */
  async search(query, language = 'en') {
    own(this?.caller);
    const words = String(query || '').trim();
    if (words.length < 2) return [];
    return placesFrom(await json(searchUrl(words, String(language).slice(0, 2).toLowerCase())));
  },
});

// ── rev/weather ──

/** The weather now in a line: '14° Light rain · H 17° L 9°'. */
function line(forecast) {
  const units = unitsOf(state.units, navigator.language || 'en');
  const c = forecast.current;
  const today = dayAt(forecast.daily, Date.now());
  const range = today >= 0 ? ` · H ${temperature(forecast.daily.max[today], units)} L ${temperature(forecast.daily.min[today], units)}` : '';
  return `${temperature(c.temperature, units)} ${condition(c.code, c.isDay).text}${range}`;
}
let found = [];
atmos.commands.handle('weather', async ({ args, value }) => {
  const words = String(args || '').trim();
  const key = typeof value === 'string' && value ? value : words ? null : homeKey(state, here);
  // One of yours: what's kept (fetched if it's stale).
  if (key && placeFor(key, state, here)) {
    const kept = await refresh(key);
    const place = placeFor(key, state, here);
    return { done: kept?.forecast ? `${place.name}: ${line(kept.forecast)}` : `No forecast for ${place.name} yet` };
  }
  // Anywhere: the place searched for (the row chosen, else the first found), asked for once, not kept.
  const place = found.find(one => one.id === value) || (words.length >= 2 ? placesFrom(await json(searchUrl(words)))[0] : null);
  if (!place) return { done: words ? `No place called “${words}”` : 'Add a place in Weather first', keep: !!words };
  const forecast = forecastFrom(await json(forecastUrl(place.lat, place.lon)));
  return { done: forecast ? `${place.name}: ${line(forecast)}` : `No forecast for ${place.name}` };
}, {
  async suggest({ args }) {
    const words = String(args || '').trim();
    if (words.length >= 2) {
      found = await json(searchUrl(words)).then(placesFrom, () => []);
      return found.map(place => ({ title: place.name, sub: place.sub, value: place.id, complete: place.name }));
    }
    const keys = [...(here ? [HERE] : []), ...placesOf(state).map(place => place.id)];
    return keys.map(key => {
      const place = placeFor(key, state, here);
      const forecast = keptFor(state, key)?.forecast;
      return { title: place.name, sub: forecast ? line(forecast) : 'No forecast yet', value: key };
    });
  },
});
