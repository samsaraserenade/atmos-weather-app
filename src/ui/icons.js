// The app's few line glyphs (its bar and the places list), on a 24 grid in currentColor.
// The weather's own icons are pixel art (pixel-icons.js).

const svg = (body, size) => `<svg viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;

export const ICONS = {
  more: svg('<circle cx="6" cy="12" r="1.2" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="1.2" fill="currentColor" stroke="none"/><circle cx="18" cy="12" r="1.2" fill="currentColor" stroke="none"/>', 15),
  close: svg('<path d="M7 7l10 10M17 7L7 17"/>', 12),
};
