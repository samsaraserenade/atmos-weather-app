// Weather's app: the place's weather as a picture (src/print), and the days
// at its foot. Drag to an hour or pick a day and the picture is then's; it
// comes back to now by itself, on a double click or on Esc.
// Places: your own (Atmos's location) and any you add; units your
// region's unless you choose. The forecasts are boot.js's (atmos.state);
// this asks it to refresh and to search for places through atmos.call().
import atmos from 'atmos-sdk';
import { condition } from './src/conditions.js';
import { dayAt, hourAt } from './src/forecast.js';
import { HERE, PLACES_MAX, keptFor, placeFor, placesOf, shownKey, homeKey } from './src/settings.js';
import { UNIT_CHOICES, unitsOf, temperature, toTemperature } from './src/units.js';
import { mountCard } from './src/print/card.js';
import { fromWeatherCode } from './src/print/scene.js';
import { daysHtml } from './src/ui/rows.js';
import { pixelIcon, pixelIconSize } from './src/ui/pixel-icons.js';
import { ICONS, MENU } from './src/ui/icons.js';

const sheet = Object.assign(document.createElement('link'), { rel: 'stylesheet', href: new URL('./assets/panel.css', import.meta.url).href });
document.head.append(sheet);
if (atmos.surface.titlebar !== false && atmos.surface.presentation === 'full') document.documentElement.style.setProperty('--top', '28px');

const SELF = `plugin:${atmos.extension.id}`;
// The pixel icons' size: a whole number of the screen's pixels a pixel of theirs, again when the scale changes.
const iconSize = () => document.documentElement.style.setProperty('--px-icon', `${pixelIconSize(devicePixelRatio)}px`);
iconSize();
atmos.lifecycle.listen(window, 'resize', iconSize);
const locale = navigator.language || 'en';
const HOUR = 3600_000;
const esc = value => String(value ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);

document.body.innerHTML = `
  <main class="weather" data-atmos-glass="panel">
    <section class="stage">
      <ol class="days" aria-label="Days"></ol>
    </section>
    <div class="empty" hidden></div>
  </main>`;

const $ = (selector, from = document) => from.querySelector(selector);
const daysEl = $('.days');

let state = await atmos.state.get();
let here = await atmos.location.get().catch(() => null);
let units = unitsOf(state.units, locale);
let pick = null;          // null: now; else { hour: index in hourly, day: index in daily }

const placeKey = () => shownKey(state, here);
const zoneOf = kept => ({ timezone: kept?.forecast?.timezone || undefined, units, locale });

/** Change the state, and this frame's copy (onChange only tells of other frames'). */
async function patch(change) {
  state = { ...state, ...change };
  render();
  await atmos.state.update(change);
}

/** The index of a day's first hour. */
const dayStart = (forecast, day) => Math.max(0, hourAt(forecast.hourly, forecast.daily.time[day]));

/** A moment as hours into its day. */
const hourOf = (time, start) => (time === null ? undefined : (time - start) / HOUR);

let daysShown = '';
function render() {
  units = unitsOf(state.units, locale);
  const key = placeKey();
  const place = key ? placeFor(key, state, here) : null;
  const kept = keptFor(state, key);
  const forecast = kept?.forecast;
  const empty = $('.empty');
  document.body.classList.toggle('no-forecast', !forecast);
  if (!place || !forecast) {
    empty.hidden = false;
    empty.innerHTML = !place
      ? '<p><button type="button" class="link add-place">Add a place</button> to see its weather.</p>'
      : kept?.error ? `<p>${esc(kept.error)}. <button type="button" class="link retry">Try again</button></p>` : '<p>Asking Open-Meteo…</p>';
    return;
  }
  empty.hidden = true;
  const now = Date.now();
  const zone = zoneOf(kept);
  const liveHour = hourAt(forecast.hourly, now);
  if (pick && !forecast.hourly.time[pick.hour]) pick = null;
  const live = !pick;
  const index = live ? liveHour : pick.hour;
  const at = live ? now : forecast.hourly.time[index];
  const day = live ? dayAt(forecast.daily, now) : pick.day;

  // The day shown, midnight to midnight, as the card draws it; now as it is.
  const { hourly, daily } = forecast;
  const from = dayStart(forecast, day);
  const hours = hourly.time.slice(from, from + 25).map((_, k) => {
    const i = from + k, c = i === liveHour ? forecast.current : { temperature: hourly.temperature[i], code: hourly.code[i] };
    return { temp: c.temperature === null ? null : toTemperature(c.temperature, units), ...fromWeatherCode(c.code) };
  });
  card.set({
    location: place.name,
    hourly: hours, sunrise: hourOf(daily.sunrise[day], daily.time[day]), sunset: hourOf(daily.sunset[day], daily.time[day]),
    unit: units.temperature === 'f' ? 'F' : 'C', clock: units.clock === '12' ? 12 : 24, hour: index - from,
    // The days to go on to over midnight, the hours before this one, and whether it snowed in the last of them.
    before: day > dayAt(daily, now), after: Number.isFinite(daily.max[day + 1]) && dayStart(forecast, day + 1) > from,
    from: day * 24, snowed: hourly.code.slice(Math.max(0, from - 24), from).filter(code => fromWeatherCode(code).condition === 'snow').length > 1 ? 1 : 0,
  });
  const days = daysHtml(forecast, { now, chosen: day, zone, units });
  if (days !== daysShown) { daysEl.innerHTML = daysShown = days; fitDays(); }
}

/** As many days as sit as close as the picture's own ten do: more in a wider window, never spread apart. */
function fitDays() {
  const cell = parseFloat(getComputedStyle(daysEl).getPropertyValue('--cell')) || 0;
  const fit = Math.max(1, Math.round(daysEl.clientWidth / Math.max(26 * cell, 34)));
  [...daysEl.children].forEach((day, i) => { day.hidden = i >= fit; });
}
new ResizeObserver(fitDays).observe(daysEl);

// ── Picking a time ──────────────────────────────────────────────────────

const card = mountCard($('.stage'), {
  onHour(hour, days) {
    const forecast = keptFor(state, placeKey())?.forecast;
    if (!forecast) return;
    const day = (pick?.day ?? dayAt(forecast.daily, Date.now())) + days, index = dayStart(forecast, day) + hour;
    pick = index === hourAt(forecast.hourly, Date.now()) ? null : { hour: index, day };
    render();
  },
});
daysEl.addEventListener('click', event => {
  const button = event.target.closest('[data-day]');
  if (!button) return;
  const forecast = keptFor(state, placeKey())?.forecast;
  const day = Number(button.dataset.day);
  if (pick?.day === day || (day === dayAt(forecast.daily, Date.now()) && !pick)) { pick = null; render(); return; }
  if (day === dayAt(forecast.daily, Date.now())) { pick = null; render(); return; }
  // Another day: its early afternoon.
  const hour = hourAt(forecast.hourly, forecast.daily.time[day] + 14 * HOUR);
  pick = hour >= 0 ? { hour, day } : null;
  render();
});

// Back to now: a double click on the picture, Esc, or a minute left alone.
const IDLE = 60_000;
let idle = 0;
function toNow() {
  if (!pick || popover) return;
  pick = null;
  render();
}
for (const name of ['pointermove', 'pointerdown', 'pointerup', 'keydown']) document.addEventListener(name, () => { clearTimeout(idle); idle = setTimeout(toNow, IDLE); }, { capture: true, passive: true });
$('.card').addEventListener('dblclick', toNow);
document.addEventListener('keydown', event => { if (event.key === 'Escape') toNow(); });

// ── Places ──────────────────────────────────────────────────────────────

let popover = null;
function closePlaces() {
  popover?.remove();
  popover = null;
}

/** The places list, its corner where the menu was (or the link that opened it), all of it in the window. */
function openPlaces(x, y) {
  if (popover) { closePlaces(); return; }
  popover = document.createElement('div');
  popover.className = 'popover';
  popover.setAttribute('role', 'dialog');
  popover.setAttribute('aria-label', 'Places');
  popover.innerHTML = `<input type="search" class="find" placeholder="Add a place…" aria-label="Search for a place" maxlength="60">
    <ul class="place-list"></ul>`;
  document.body.append(popover);
  const input = $('.find', popover), list = $('.place-list', popover);
  let results = [], searchAt = 0, timer = null;

  const row = (key, name, sub, { removable = false, result = false } = {}) => {
    const now = keptFor(state, key)?.forecast?.current;
    const right = result ? '' : now ? `${pixelIcon(condition(now.code, now.isDay).icon, { night: now.isDay === false })}<span class="p-temp">${temperature(now.temperature, units)}</span>` : '';
    return `<li class="place-row${key === placeKey() && !result ? ' on' : ''}" tabindex="0" data-key="${esc(key)}"${result ? ' data-result="1"' : ''}>
      <span class="p-text"><span class="p-name">${esc(name)}</span>${sub ? `<span class="p-sub">${esc(sub)}</span>` : ''}</span>
      ${right}${removable ? `<button type="button" class="icon p-remove" title="Remove" data-remove="${esc(key)}">${ICONS.close}</button>` : ''}</li>`;
  };
  const show = () => {
    const places = placesOf(state);
    const words = input.value.trim();
    if (!words) {
      list.innerHTML = (here ? row(HERE, here.label || 'Your location', 'Your location') : '') + places.map(place => row(place.id, place.name, place.sub, { removable: true })).join('');
    } else {
      list.innerHTML = results.length ? results.map(place => row(place.id, place.name, place.sub, { result: true })).join('')
        : `<li class="place-note">${Date.now() - searchAt < 1500 ? 'Searching…' : 'No places by that name.'}</li>`;
    }
  };
  const choose = async element => {
    const key = element.dataset.key;
    if (element.dataset.result) {
      const place = results.find(one => one.id === key);
      if (!place) return;
      const places = placesOf(state);
      if (!places.some(one => one.id === place.id)) {
        if (places.length >= PLACES_MAX) { list.innerHTML = `<li class="place-note">That’s ${PLACES_MAX} places: remove one first.</li>`; return; }
        places.push(place);
      }
      closePlaces();
      pick = null;
      await patch({ places, shown: place.id });
    } else {
      closePlaces();
      pick = null;
      await patch({ shown: key });
    }
    void atmos.call(SELF, 'refresh', key).catch(() => {});
  };
  input.addEventListener('input', () => {
    clearTimeout(timer);
    results = [];
    searchAt = Date.now();
    show();
    const words = input.value.trim();
    if (words.length < 2) return;
    timer = setTimeout(async () => {
      try { results = await atmos.call(SELF, 'search', words, locale.slice(0, 2)); } catch { results = []; }
      if (input.value.trim() === words) { searchAt = 0; show(); }
    }, 260);
  });
  input.addEventListener('keydown', event => {
    if (event.key === 'Enter') { const first = $('.place-row', list); if (first) void choose(first); }
    if (event.key === 'ArrowDown') { event.preventDefault(); $('.place-row', list)?.focus(); }
  });
  list.addEventListener('click', async event => {
    const remove = event.target.closest('[data-remove]');
    if (remove) {
      event.stopPropagation();
      const places = placesOf(state).filter(place => place.id !== remove.dataset.remove);
      await patch({ places, ...(state.shown === remove.dataset.remove ? { shown: homeKey({ ...state, places }, here) } : {}) });
      show();
      return;
    }
    const element = event.target.closest('.place-row');
    if (element) void choose(element);
  });
  list.addEventListener('keydown', event => {
    const element = event.target.closest('.place-row');
    if (!element) return;
    if (event.key === 'Enter') void choose(element);
    if (event.key === 'ArrowDown') { event.preventDefault(); element.nextElementSibling?.focus(); }
    if (event.key === 'ArrowUp') { event.preventDefault(); (element.previousElementSibling || input).focus(); }
  });
  show();
  popover.style.left = `${Math.max(10, Math.min(x, innerWidth - popover.offsetWidth - 10))}px`;
  const top = Math.max(10, Math.min(y, innerHeight - Math.max(popover.offsetHeight, 300) - 10)); // room for what a search finds
  popover.style.top = `${top}px`;
  popover.style.maxHeight = `${Math.min(440, innerHeight - top - 10)}px`;
  input.focus();
}

document.addEventListener('pointerdown', event => {
  if (popover && !popover.contains(event.target)) closePlaces();
});
document.addEventListener('keydown', event => { if (event.key === 'Escape' && popover) closePlaces(); });
document.addEventListener('click', event => {
  if (event.target.closest('.add-place')) openPlaces(event.clientX, event.clientY);
  if (event.target.closest('.retry')) { const key = placeKey(); if (key) void atmos.call(SELF, 'refresh', key, true).catch(() => {}); }
});

// ── Right click: the place, units, refresh, credits ───────────────────────────

document.addEventListener('contextmenu', event => {
  if (popover?.contains(event.target)) return;
  event.preventDefault();
  closePlaces();
  const { clientX: x, clientY: y } = event;
  // The places to choose between, when there's more than one: yours (Atmos's location) and any you added.
  const places = [...(here ? [[HERE, here.label || 'Your location']] : []), ...placesOf(state).map(place => [place.id, place.name])];
  const key = placeKey(), error = keptFor(state, key)?.error;
  void atmos.contextMenu.open(x, y, [
    ...(places.length > 1 ? places.map(([id, label]) => ({
      id: `place:${id}`, label, icon: MENU.place, checked: id === key,
      run: () => { pick = null; void patch({ shown: id }); void atmos.call(SELF, 'refresh', id).catch(() => {}); },
    })) : []),
    { id: 'places', label: 'Add or remove places…', icon: MENU.places, run: () => openPlaces(x, y) },
    { type: 'separator' },
    // Each offers the other one.
    ...Object.entries(UNIT_CHOICES).map(([unit, choices]) => {
      const [value, label] = choices.find(([value]) => value !== units[unit]);
      return { id: unit, label: unit === 'clock' ? `${label} clock` : `Show ${label}`, icon: MENU[unit], run: () => patch({ units: { ...units, [unit]: value } }) };
    }),
    { type: 'separator' },
    ...(error ? [{ type: 'meta', label: error }] : []),
    ...(key ? [{ id: 'refresh', label: 'Refresh', icon: MENU.refresh, run: () => void atmos.call(SELF, 'refresh', key, true).catch(() => {}) }] : []),
    { id: 'forecast', label: 'Weather by Open-Meteo', icon: MENU.forecast, run: () => window.open('https://open-meteo.com/') },
    { id: 'art', label: 'Art by Aaditya Chowdhury', icon: MENU.art, run: () => window.open('https://chatcn.dev/docs/components/pixel-weather') },
  ]);
});

// Another frame changed the state (boot.js's forecasts); your location changed; time moves on.
atmos.lifecycle.onCleanup(atmos.state.onChange(next => { state = next || {}; render(); }));
atmos.lifecycle.onCleanup(atmos.location.onChange(next => { here = next; render(); }));
atmos.lifecycle.setInterval(render, 60_000);
atmos.lifecycle.onCleanup(() => card.destroy());
atmos.lifecycle.onCleanup(atmos.surface.trackGlass());

render();
if (placeKey()) void atmos.call(SELF, 'refresh', placeKey()).catch(() => {});
