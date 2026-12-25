// Weather on the taskbar: the weather now in two words, and beside them a small square of the picture as it is now.
import { dayAt, hourAt } from './forecast.js';
import { condition } from './conditions.js';
import { temperature } from './units.js';
import { dayStart, pictureDay } from './day.js';
import { CW, K, X0, createDay, createScene, lightAt, paletteAt, widen } from './print/scene.js';

/** The square is this many of the scene's cells across, a pixel each: the taskbar draws it smaller, sharp on any screen. */
const SIZE = 80;
/** More sky than the scene has by itself, for a high sun. */
const UP = 60;

/** What it says: { text, sub, title }, or null with no forecast. */
export function slotWords(forecast, { place, units, now = Date.now() }) {
  if (!forecast) return null;
  const c = forecast.current, today = dayAt(forecast.daily, now), like = condition(c.code, c.isDay).text;
  const range = today >= 0 ? ` · H ${temperature(forecast.daily.max[today], units)} L ${temperature(forecast.daily.min[today], units)}` : '';
  return { text: temperature(c.temperature, units), sub: like, title: `${place.name}: ${like}${range}` };
}

let scene = null;
/**
 * The square of the picture now: { size, pixels } (RGBA), or null. It looks at the sun or the moon while
 * there's one to see, else at the cabin.
 */
export function slotPicture(forecast, { place, units, now = Date.now() }) {
  const today = dayAt(forecast.daily, now), index = hourAt(forecast.hourly, now);
  if (today < 0 || index < 0) return null;
  const given = pictureDay(forecast, today, { place, units, now });
  const day = createDay(given.hourly, given), h = Math.min(index - dayStart(forecast, today), 23.999), P = paletteAt(day, h);
  if (!scene) { widen(CW, UP); scene = createScene(); }
  scene.render(day, P, { h, t: 0, rainT: 0, flash: 0, bolt: false });
  const { idx } = scene, rows = idx.length / CW, light = lightAt(day.solar(h)), { rain, snow, storm, fog } = day.levels(h);
  const clear = light.up && light.y < 60 && Math.max(rain, snow, storm, fog) < 0.4;
  const left = Math.round(X0 + (clear ? light.x : 88) * K - SIZE / 2), top = Math.round(UP + (clear ? light.y : 58) * K - SIZE * (clear ? 0.42 : 0.5));
  const pixels = new Uint8ClampedArray(SIZE * SIZE * 4);
  for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) {
    const cx = Math.min(CW - 1, Math.max(0, left + x)), cy = Math.min(rows - 1, Math.max(0, top + y));
    pixels.set([...P.mix[idx[cy * CW + cx]], 255], (y * SIZE + x) * 4);
  }
  return { size: SIZE, pixels };
}

let drawn = { key: '', image: null };
/** All of it, as atmos.taskbar.set takes it: its picture drawn again only when the hour or the forecast changes. */
export function slotFor(kept, options) {
  const { place, units, now = Date.now() } = options, forecast = kept?.forecast, words = slotWords(forecast, { ...options, now });
  if (!words) return null;
  const key = [place.key, kept.at, hourAt(forecast.hourly, now), units.temperature].join('|');
  if (key !== drawn.key) {
    const picture = slotPicture(forecast, { ...options, now });
    let image = null;
    if (picture) {
      const canvas = Object.assign(document.createElement('canvas'), { width: SIZE, height: SIZE });
      canvas.getContext('2d').putImageData(new ImageData(picture.pixels, SIZE, SIZE), 0, 0);
      image = canvas.toDataURL('image/png');
    }
    drawn = { key, image };
  }
  return { ...words, image: drawn.image };
}
