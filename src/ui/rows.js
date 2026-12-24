// The days under the picture: a row of them, in its inks. Markup only; panel.js wires it.

import { condition } from '../conditions.js';
import { dayAt } from '../forecast.js';
import { inkIcon } from './pixel-icons.js';
import { temperature, dayName, weekday } from '../units.js';

const esc = value => String(value ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);

/** The days from today, each its name, weather, high and low; the chosen one marked. */
export function daysHtml(forecast, { now, chosen = -1, zone, units }) {
  const daily = forecast.daily;
  const today = dayAt(daily, now);
  if (today < 0) return '';
  return daily.time.map((time, d) => {
    if (d < today || daily.max[d] === null) return ''; // the last may have no numbers yet
    const { text, icon } = condition(daily.code[d], true);
    return `<li><button type="button" class="day${d === chosen ? ' on' : ''}" data-day="${d}" title="${esc(`${dayName(d, today, time, zone)}: ${text}`)}">
      <span class="d-name">${esc(weekday(time, zone))}</span>${inkIcon(icon)}
      <span class="d-high">${temperature(daily.max[d], units)}</span><span class="d-low">${temperature(daily.min[d], units)}</span>
    </button></li>`;
  }).join('');
}
