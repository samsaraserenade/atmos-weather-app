// The app's few line glyphs (the places list, the menu), on a 24 grid in currentColor.
// The weather's own icons are pixel art (pixel-icons.js).

const svg = (body, size) => `<svg viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;

export const ICONS = {
  close: svg('<path d="M7 7l10 10M17 7L7 17"/>', 12),
};

// The menu's, drawn as Atmos draws its own menus' (context-menu.css, ctx-ico).
const row = body => `<svg class="ctx-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">${body}</svg>`;

export const MENU = {
  place: row('<path d="M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/>'),
  places: row('<path d="M12 5v14M5 12h14"/>'),
  temperature: row('<path d="M14 14.5V5a2 2 0 0 0-4 0v9.5a4 4 0 1 0 4 0z"/>'),
  clock: row('<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>'),
  refresh: row('<path d="M20 12a8 8 0 1 1-2.3-5.7L20 8.5"/><path d="M20 4v4.5h-4.5"/>'),
  forecast: row('<path d="M7 18a4 4 0 0 1-.5-8A6 6 0 0 1 18 9.6 4.2 4.2 0 0 1 17.5 18z"/>'),
  art: row('<path d="M4 20l1-4L16 5l3 3L8 19z"/><path d="M14 7l3 3"/>'),
};
