import test from 'node:test';
import assert from 'node:assert/strict';
import { daysHtml } from '../src/ui/rows.js';
import { createDay, createScene, paletteAt, widen, CW, SH } from '../src/print/scene.js';
import { inkIcon, pixelIcon, pixelIconSize, iconGrid, colourOf, ICON_NAMES, GRID } from '../src/ui/pixel-icons.js';
import { forecastFrom } from '../src/forecast.js';
import { moonAngle } from '../src/moon.js';
import { regionUnits } from '../src/units.js';

const DAY = Date.UTC(2026, 9, 25);
const HOUR = 3600_000;

/** A forecast for London on 25 October, from yesterday, sunrise 06:41, sunset 16:46. */
function london() {
  const T0 = (DAY - 86400_000) / 1000;
  const hours = Array.from({ length: 96 }, (_, i) => i);
  const each = value => hours.map(value);
  return forecastFrom({
    timezone: 'Europe/London',
    current: { time: DAY / 1000 + 10 * 3600, temperature_2m: 11.4, apparent_temperature: 6, weather_code: 2, is_day: 1, wind_speed_10m: 26, wind_direction_10m: 260, wind_gusts_10m: 56, relative_humidity_2m: 59, pressure_msl: 997, visibility: 22000, uv_index: 1, dew_point_2m: 3, cloud_cover: 50 },
    hourly: {
      time: each(i => T0 + i * 3600), temperature_2m: each(i => 8 + 4 * Math.sin((i - 9) / 24 * 2 * Math.PI)), weather_code: each(i => (i === 40 ? 61 : 1)), is_day: each(i => ((i % 24) > 6 && (i % 24) < 17 ? 1 : 0)),
      precipitation_probability: each(i => (i === 40 ? 60 : 0)), precipitation: each(i => (i === 40 ? 0.6 : 0)), pressure_msl: each(() => 1000), uv_index: each(() => 0), wind_speed_10m: each(() => 10),
      relative_humidity_2m: each(() => 70), dew_point_2m: each(() => 4), visibility: each(() => 20000), cloud_cover: each(() => 40),
    },
    daily: {
      time: [0, 1, 2, 3].map(d => T0 + d * 86400), weather_code: [61, 2, 3, 80], temperature_2m_max: [12, 13, 18, 10], temperature_2m_min: [7, 9, 10, 4],
      sunrise: [0, 1, 2, 3].map(d => T0 + d * 86400 + 6.68 * 3600), sunset: [0, 1, 2, 3].map(d => T0 + d * 86400 + 16.77 * 3600), daylight_duration: [36500, 36300, 36100, 35900],
      precipitation_probability_max: [100, 10, 60, 0], precipitation_sum: [18, 0, 2, 0],
    },
  });
}

test('the days: from today, high and low, the chosen one marked, icons in the picture\'s inks', () => {
  const days = daysHtml(london(), { now: DAY + 10.5 * HOUR, chosen: 2, zone: { timezone: 'Europe/London', locale: 'en-GB' }, units: regionUnits('en-GB') });
  assert.equal((days.match(/data-day="/g) || []).length, 3, 'not yesterday');
  assert.match(days, /class="day on" data-day="2"/);
  assert.match(days, />18°<.*>10°</);
  for (const name of ICON_NAMES) assert.match(inkIcon(name), /--ink-3-px/, `${name}: not lost on the dark`);
});

test('the picture: any width, every cell an ink; the light of the hour; the same hour the same picture', () => {
  const hours = Array.from({ length: 25 }, () => ({ temp: 5, condition: 'clear' }));
  const day = createDay(hours, { sunrise: 8.4, sunset: 15.9 });
  const draw = h => {
    const { idx, render } = createScene();
    render(day, paletteAt(day, h), { h, t: 0, rainT: 0, flash: 0, bolt: false });
    return idx.slice(0, CW * SH);
  };
  const mean = a => a.reduce((sum, v) => sum + v, 0) / a.length;
  for (const [cells, up] of [[276, 0], [276, 200], [500, 0], [900, 40]]) {
    widen(cells, up);
    const noon = draw(12), night = draw(23);
    assert.equal(noon.length, cells * SH);
    assert.ok(noon.every(k => k <= 3));
    assert.ok(mean(noon) > mean(night) + 0.4, `${cells}: ${mean(noon)} by day, ${mean(night)} by night`);
    assert.deepEqual(draw(12), noon);
    // The land runs to both edges: no empty column.
    for (const x of [0, cells - 1]) assert.ok(new Set(Array.from({ length: SH }, (_, y) => noon[y * cells + x])).size > 2, `${cells}: column ${x}`);
  }
});

test('the moon: full and new when they really are; the picture\'s as lit as it is, from the other side in the south', () => {
  const off = (time, angle) => Math.abs(((moonAngle(Date.parse(time)) - angle + 540) % 360) - 180);
  for (const time of ['2024-04-08T18:21Z', '2026-08-12T17:37Z']) assert.ok(off(time, 0) < 1, `new: ${time}`);
  for (const time of ['2025-03-14T06:55Z', '2026-08-28T04:18Z']) assert.ok(off(time, 180) < 1, `full: ${time}`);
  widen(276, 0);
  const hours = Array.from({ length: 25 }, () => ({ temp: 5, condition: 'clear' }));
  const night = options => {
    const day = createDay(hours, { sunrise: 8, sunset: 16, ...options }), { idx, render } = createScene();
    render(day, paletteAt(day, 22.5), { h: 22.5, t: 0, rainT: 0, flash: 0, bolt: false });
    return idx.slice(0, CW * SH);
  };
  const bright = (picture, from = 0, to = CW) => picture.filter((k, i) => k === 3 && i % CW >= from && i % CW < to).length;
  const full = night({ moon: 170 }), half = night({ moon: 80 }), dark = night({ moon: 350 });
  assert.ok(bright(full) > bright(half) && bright(half) > bright(dark), 'the fuller, the brighter');
  assert.deepEqual(night({}), night({ moon: 180 - 22.5 * 0.508 }), 'a day that doesn\'t say: full');
  assert.notDeepEqual(night({ moon: 80, south: true }), half);
});

test('pixel icons: drawn for Weather on a 16 grid, crisp, each its weather\'s colours, bluer at night but the moon; a pixel of theirs a whole number of the screen\'s; an unknown name a cloud', () => {
  for (const name of ['clear', 'clear-night', 'partly', 'partly-night', 'cloudy', 'overcast', 'fog', 'drizzle', 'rain', 'heavy-rain', 'showers', 'showers-night', 'sleet', 'snow', 'heavy-snow', 'thunder', 'hail']) {
    assert.ok(ICON_NAMES.includes(name), name);
    const grid = iconGrid(name);
    assert.equal(grid.length, GRID);
    assert.ok(grid.every(row => row.length === GRID), name);
    const drawn = grid.flat().filter(letter => letter !== '.').length;
    assert.ok(drawn > 40 && drawn < GRID * GRID * 0.6, `${name}: ${drawn} pixels`);
    assert.ok(grid.flat().every(letter => letter === '.' || colourOf(letter)), `${name}: every letter in the palette`);
    assert.match(pixelIcon(name), /shape-rendering="crispEdges"/);
  }
  assert.match(pixelIcon('<b>'), /class="px px-cloudy"/);
  // Colour says the weather: the sun warm, rain blue, cloud grey.
  const mean = name => {
    const sum = [0, 0, 0]; let n = 0;
    for (const letter of iconGrid(name).flat()) if (letter !== '.') { const c = colourOf(letter); [1, 3, 5].forEach((at, i) => { sum[i] += parseInt(c.slice(at, at + 2), 16); }); n++; }
    return sum.map(v => v / n);
  };
  const [sr, , sb] = mean('clear'), [rr, , rb] = mean('rain'), [cr, , cb] = mean('cloudy');
  assert.ok(sr - sb > 120, `the sun warm: ${mean('clear')}`);
  assert.ok(rb - rr > 60, `rain blue: ${mean('rain')}`);
  assert.ok(Math.abs(cb - cr) < 20, `cloud grey: ${mean('cloudy')}`);
  const fills = svg => [...svg.matchAll(/fill="(#[0-9a-f]{6})"/g)].map(m => m[1]);
  const day = fills(pixelIcon('rain')), night = fills(pixelIcon('rain', { night: true }));
  const blue = c => parseInt(c.slice(5, 7), 16) - parseInt(c.slice(1, 3), 16);
  assert.ok(night.every((c, i) => blue(c) >= blue(day[i])), `bluer at night: ${day} → ${night}`);
  assert.deepEqual(fills(pixelIcon('clear-night', { night: true })), fills(pixelIcon('clear-night')), 'the moon and stars light themselves');
  for (const dpr of [1, 1.25, 1.5, 2, 2.5]) {
    const perPixel = (pixelIconSize(dpr) * dpr) / GRID;
    assert.ok(Math.abs(perPixel - Math.round(perPixel)) < 1e-9 && perPixel >= 1, `at ${dpr}: ${perPixel} screen pixels a pixel`);
  }
  assert.equal(pixelIconSize(1.25), 25.6, 'about 24 points at 125 %');
});
