// A forecast's day as the picture draws it (print/scene.js createDay), midnight to midnight, now as it is: for the app and the taskbar.
import { hourAt } from './forecast.js';
import { moonAngle } from './moon.js';
import { fromWeatherCode } from './print/scene.js';
import { toTemperature } from './units.js';

const HOUR = 3600_000;

/** The index of a day's first hour. */
export const dayStart = (forecast, day) => Math.max(0, hourAt(forecast.hourly, forecast.daily.time[day]));

/** A moment as hours into its day. */
const hourOf = (time, start) => (time === null ? undefined : (time - start) / HOUR);

export function pictureDay(forecast, day, { place, units, now = Date.now() }) {
  const { hourly, daily } = forecast, from = dayStart(forecast, day), live = hourAt(hourly, now);
  return {
    hourly: hourly.time.slice(from, from + 25).map((_, k) => {
      const i = from + k, c = i === live ? forecast.current : { temperature: hourly.temperature[i], code: hourly.code[i] };
      return { temp: c.temperature === null ? null : toTemperature(c.temperature, units), ...fromWeatherCode(c.code) };
    }),
    sunrise: hourOf(daily.sunrise[day], daily.time[day]), sunset: hourOf(daily.sunset[day], daily.time[day]),
    unit: units.temperature === 'f' ? 'F' : 'C',
    // The hours before this day, and whether it snowed in the last of them.
    from: day * 24, snowed: hourly.code.slice(Math.max(0, from - 24), from).filter(code => fromWeatherCode(code).condition === 'snow').length > 1 ? 1 : 0,
    moon: moonAngle(daily.time[day]), south: place.lat < 0,
  };
}
