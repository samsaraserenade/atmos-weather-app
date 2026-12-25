import test from 'node:test';
import assert from 'node:assert/strict';
import { forecastFrom } from '../src/forecast.js';
import { slotPicture, slotWords } from '../src/slot.js';
import { pictureDay } from '../src/day.js';

const HOUR = 3600_000, DAY = Date.UTC(2026, 11, 25), T0 = DAY / 1000 - 86400;
const place = { key: 'here', name: 'London', lat: 51.5 }, units = { temperature: 'c', clock: '24' };
/** Yesterday, today and tomorrow in London, `code` all day, 4° now. */
const forecast = (code, hour = 13) => forecastFrom({
  timezone: 'Europe/London', current: { time: DAY / 1000 + hour * 3600, temperature_2m: 4.4, weather_code: code, is_day: hour > 8 && hour < 16 ? 1 : 0 },
  hourly: { time: Array.from({ length: 72 }, (_, i) => T0 + i * 3600), temperature_2m: Array(72).fill(3), weather_code: Array(72).fill(code) },
  daily: { time: [0, 1, 2].map(d => T0 + d * 86400), weather_code: [code, code, code], temperature_2m_max: [6, 7, 8], temperature_2m_min: [1, -2, 0],
    sunrise: [0, 1, 2].map(d => T0 + d * 86400 + 8.1 * 3600), sunset: [0, 1, 2].map(d => T0 + d * 86400 + 15.9 * 3600) },
});
const at = hour => ({ place, units, now: DAY + hour * HOUR + 60_000 });

test('the taskbar\'s words: how warm, what it\'s like, and the day in its tooltip; nothing with no forecast', () => {
  assert.deepEqual(slotWords(forecast(61), at(13)), { text: '4°', sub: 'Light rain', title: 'London: Light rain · H 7° L -2°' });
  assert.equal(slotWords(null, at(13)), null);
});

test('its picture: a square of the scene now, brighter by day, another in the rain; none past the forecast', () => {
  const light = (code, hour) => { const { size, pixels } = slotPicture(forecast(code, hour), at(hour)); assert.equal(pixels.length, size * size * 4); return pixels.reduce((sum, v) => sum + v, 0) / pixels.length; };
  assert.ok(light(0, 13) > light(0, 22) + 40);
  assert.ok(light(0, 13) > light(65, 13) + 20);
  assert.equal(slotPicture(forecast(0), at(24 * 9)), null);
  assert.deepEqual(slotPicture(forecast(0), at(13)), slotPicture(forecast(0), at(13)), 'the same hour, the same picture');
});

test('the day the app and the taskbar draw: from midnight, now as it is', () => {
  const day = pictureDay(forecast(61), 1, at(13));
  assert.equal(day.hourly.length, 25);
  assert.equal(day.hourly[13].temp, 4.4);
  assert.equal(day.hourly[12].temp, 3);
  assert.ok(Math.abs(day.sunrise - 8.1) < 1e-9 && day.from === 24 && day.snowed === 0);
});
