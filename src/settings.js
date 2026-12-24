// Weather's state, as kept in atmos.state (every frame sees it) and
// checked here: anything missing or out of range falls back to a default.
//
//   places            [{ id, name, sub, country, lat, lon }]  the places you added (your own location is 'here')
//   shown             'here' | a place's id                    the place the app shows
//   units             { temperature, wind, … }                 units.js; missing: your region's
//   'forecast:<key>'  { at, lat, lon, label, forecast, error, failedAt }   boot.js keeps these

import { validPoint } from './forecast.js';

export const PLACES_MAX = 12;
export const HERE = 'here';

const text = (value, max) => (typeof value === 'string' ? value.replace(/[\p{Cc}\p{Cf}]/gu, ' ').trim().slice(0, max) : '');

/** The places you added, checked (at most PLACES_MAX, no two the same). */
export function placesOf(state) {
  const list = Array.isArray(state?.places) ? state.places : [];
  const seen = new Set([HERE]);
  const out = [];
  for (const place of list) {
    const id = text(place?.id, 40);
    if (!id || seen.has(id) || !validPoint(place?.lat, place?.lon)) continue;
    seen.add(id);
    out.push({ id, name: text(place.name, 80) || 'A place', sub: text(place.sub, 120), country: text(place.country, 2), lat: place.lat, lon: place.lon });
    if (out.length >= PLACES_MAX) break;
  }
  return out;
}

/** 'home': your location when Atmos has one, else your first place (null with neither). */
export function homeKey(state, here) {
  if (here) return HERE;
  return placesOf(state)[0]?.id ?? null;
}

/** A key ('here', 'home', a place's id) as the place it is now: { key, name, sub, lat, lon } or null. */
export function placeFor(key, state, here) {
  const which = key === 'home' ? homeKey(state, here) : key;
  if (which === HERE) return here ? { key: HERE, name: here.label || 'Your location', sub: 'Your location', lat: here.lat, lon: here.lon, here: true } : null;
  const place = placesOf(state).find(one => one.id === which);
  return place ? { key: place.id, name: place.name, sub: place.sub, lat: place.lat, lon: place.lon, here: false } : null;
}

/** The place the app shows: the one chosen if it's still there, else home. */
export function shownKey(state, here) {
  const chosen = typeof state?.shown === 'string' ? state.shown : null;
  if (chosen && placeFor(chosen, state, here)) return chosen;
  return homeKey(state, here);
}

/** What boot.js kept for a place, or null: { at, lat, lon, label, forecast, error, failedAt }. */
export function keptFor(state, key) {
  const kept = key ? state?.[`forecast:${key}`] : null;
  return kept && typeof kept === 'object' ? kept : null;
}
