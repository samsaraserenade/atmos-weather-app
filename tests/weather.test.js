import test from 'node:test';
import assert from 'node:assert/strict';
import { condition } from '../src/conditions.js';
import { forecastUrl, searchUrl, forecastFrom, placesFrom, hourAt, dayAt } from '../src/forecast.js';
import { unitsOf, regionUnits, temperature, relative, dayName } from '../src/units.js';

const HOUR = 3600_000;
const T0 = Date.UTC(2026, 9, 25, 0, 0) / 1000; // the place's midnight (UTC here), in Open-Meteo's seconds

/** An Open-Meteo answer: yesterday and three days, hour by hour, `hour(i)` giving each hour's own values. */
function answer({ hour = () => ({}), current = {} } = {}) {
  const hours = Array.from({ length: 96 }, (_, i) => i);
  const field = (name, base) => hours.map(i => hour(i)[name] ?? base);
  return {
    timezone: 'Europe/London', utc_offset_seconds: 0, elevation: 16,
    current: { time: T0 + 24 * 3600 + 10 * 3600, temperature_2m: 11, apparent_temperature: 6, relative_humidity_2m: 59, dew_point_2m: 3, is_day: 1, precipitation: 0, rain: 0, showers: 0, snowfall: 0, weather_code: 2, cloud_cover: 52, pressure_msl: 997, wind_speed_10m: 26, wind_direction_10m: 260, wind_gusts_10m: 56, visibility: 22000, uv_index: 1, ...current },
    hourly: {
      time: hours.map(i => T0 + i * 3600),
      temperature_2m: field('temperature', 10), apparent_temperature: field('apparent', 8), precipitation_probability: field('probability', 0),
      precipitation: field('precipitation', 0), rain: field('rain', 0), showers: field('showers', 0), snowfall: field('snowfall', 0),
      weather_code: field('code', 1), cloud_cover: field('cloud', 20), wind_speed_10m: field('wind', 10), wind_direction_10m: field('dir', 270),
      wind_gusts_10m: field('gusts', 20), relative_humidity_2m: field('humidity', 70), dew_point_2m: field('dew', 5), pressure_msl: field('pressure', 1000),
      visibility: field('visibility', 20000), uv_index: field('uv', 0), is_day: field('isDay', 1),
    },
    daily: {
      time: [0, 1, 2, 3].map(d => T0 + d * 86400),
      weather_code: [61, 2, 3, 3], temperature_2m_max: [12, 13, 18, 10], temperature_2m_min: [7, 9, 10, 4], apparent_temperature_max: [10, 11, 16, 8],
      apparent_temperature_min: [4, 6, 8, 1], sunrise: [0, 1, 2, 3].map(d => T0 + d * 86400 + 6.7 * 3600), sunset: [0, 1, 2, 3].map(d => T0 + d * 86400 + 16.8 * 3600),
      daylight_duration: [36500, 36300, 36100, 35900], uv_index_max: [1, 1.3, 2, 1], precipitation_sum: [18, 0, 2, 0], precipitation_probability_max: [100, 10, 60, 0],
      precipitation_hours: [14, 0, 3, 0], snowfall_sum: [0, 0, 0, 0], wind_speed_10m_max: [28, 31, 20, 15], wind_gusts_10m_max: [61, 68, 40, 30], wind_direction_10m_dominant: [230, 260, 200, 180],
    },
  };
}
const NOW = (T0 + 24 * 3600 + 10.5 * 3600) * 1000; // 10:30 today

test('conditions: words and icons from WMO codes, night icons for clear skies', () => {
  assert.deepEqual(condition(0), { text: 'Clear', icon: 'clear' });
  assert.deepEqual(condition(0, false), { text: 'Clear', icon: 'clear-night' });
  assert.deepEqual(condition(2, false), { text: 'Partly cloudy', icon: 'partly-night' });
  assert.equal(condition(80, false).icon, 'showers-night', 'showers at night: the moon, not the sun');
  assert.equal(condition(3).icon, 'overcast');
  assert.equal(condition(73).text, 'Snow');
  assert.equal(condition(999).text, '—');
});

test('Open-Meteo: what\'s asked for, and the answers checked (every time in ms; a bad value null; not a forecast, null)', () => {
  const url = new URL(forecastUrl(51.50741234, -0.1278));
  assert.equal(url.host, 'api.open-meteo.com');
  assert.equal(url.searchParams.get('latitude'), '51.5074');
  assert.equal(url.searchParams.get('timeformat'), 'unixtime');
  assert.match(url.searchParams.get('current'), /weather_code/);
  assert.match(searchUrl('  São Paulo ', 'pt'), /name=S%C3%A3o%20Paulo&count=8&language=pt/);
  assert.match(searchUrl('x', '../'), /language=en/);
  const raw = answer({ hour: i => (i === 5 ? { temperature: 'hot' } : {}) });
  const forecast = forecastFrom(raw);
  assert.equal(forecast.current.temperature, 11);
  assert.equal(forecast.current.isDay, true);
  assert.equal(forecast.hourly.time[0], T0 * 1000);
  assert.equal(forecast.hourly.temperature[5], null, 'not a number: null');
  assert.equal(forecast.daily.sunrise[1], (T0 + 86400 + 6.7 * 3600) * 1000, 'a moment, in ms');
  assert.equal(forecast.timezone, 'Europe/London');
  assert.equal(forecastFrom({ ...raw, timezone: 'x<script>' }).timezone, null);
  assert.equal(forecastFrom({}), null);
  assert.equal(forecastFrom({ ...raw, current: { time: 1 } }), null, 'no temperature');
  assert.equal(hourAt(forecast.hourly, NOW), 34);
  assert.equal(dayAt(forecast.daily, NOW), 1);
  const places = placesFrom({ results: [
    { id: 2267057, name: 'Lisbon', latitude: 38.7, longitude: -9.1, admin1: 'Lisbon‮', country: 'Portugal', country_code: 'pt' },
    { name: 'Nowhere', latitude: 300, longitude: 0 },
    { name: 'No id', latitude: 1, longitude: 2 },
  ] });
  assert.deepEqual(places.map(p => [p.id, p.name, p.sub, p.country]), [['om2267057', 'Lisbon', 'Lisbon, Portugal', 'PT'], ['at1.000,2.000', 'No id', '', '']]);
});

test('units: your region\'s unless chosen; each as you read it', () => {
  assert.deepEqual(regionUnits('en-US'), { temperature: 'f', clock: '12' });
  assert.deepEqual(regionUnits('en-GB'), { temperature: 'c', clock: '24' });
  assert.deepEqual(unitsOf({ temperature: 'f', clock: 'sundial' }, 'de-DE'), { temperature: 'f', clock: '24' });
  const metric = regionUnits('de-DE'), us = regionUnits('en-US');
  assert.equal(temperature(-0.4, metric), '0°', 'never −0');
  assert.equal(temperature(20, us), '68°');
  assert.equal(temperature(20, us, { unit: true }), '68°F');
  assert.equal(temperature(null, metric), '–');
  assert.equal(relative(Date.now() + 3 * HOUR), 'in 3 h');
  assert.equal(relative(Date.now() - 6 * 60_000), '6 min ago');
  assert.equal(dayName(2, 1, T0 * 1000, { timezone: 'Europe/London' }), 'Tomorrow');
});
