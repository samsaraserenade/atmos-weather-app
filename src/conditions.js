// What the weather is, in words and an icon, from a WMO weather code (what Open-Meteo reports).

/** Each code: its words and its icon (ui/pixel-icons.js). */
const CODES = {
  0: { text: 'Clear', icon: 'clear' },
  1: { text: 'Mostly clear', icon: 'clear' },
  2: { text: 'Partly cloudy', icon: 'partly' },
  3: { text: 'Overcast', icon: 'overcast' },
  45: { text: 'Fog', icon: 'fog' },
  48: { text: 'Freezing fog', icon: 'fog' },
  51: { text: 'Light drizzle', icon: 'drizzle' },
  53: { text: 'Drizzle', icon: 'drizzle' },
  55: { text: 'Heavy drizzle', icon: 'drizzle' },
  56: { text: 'Freezing drizzle', icon: 'sleet' },
  57: { text: 'Heavy freezing drizzle', icon: 'sleet' },
  61: { text: 'Light rain', icon: 'rain' },
  63: { text: 'Rain', icon: 'rain' },
  65: { text: 'Heavy rain', icon: 'heavy-rain' },
  66: { text: 'Freezing rain', icon: 'sleet' },
  67: { text: 'Heavy freezing rain', icon: 'sleet' },
  71: { text: 'Light snow', icon: 'snow' },
  73: { text: 'Snow', icon: 'snow' },
  75: { text: 'Heavy snow', icon: 'heavy-snow' },
  77: { text: 'Snow grains', icon: 'snow' },
  80: { text: 'Light showers', icon: 'showers' },
  81: { text: 'Showers', icon: 'showers' },
  82: { text: 'Heavy showers', icon: 'heavy-rain' },
  85: { text: 'Snow showers', icon: 'snow' },
  86: { text: 'Heavy snow showers', icon: 'heavy-snow' },
  95: { text: 'Thunderstorm', icon: 'thunder' },
  96: { text: 'Thunderstorm, hail', icon: 'hail' },
  99: { text: 'Thunderstorm, heavy hail', icon: 'hail' },
};
const UNKNOWN = { text: '—', icon: 'cloudy' };

/** The code's words and icon; clear, partly cloudy and showers have a night icon of their own (the moon for the sun). */
export function condition(code, isDay = true) {
  const known = CODES[code] || UNKNOWN;
  const icon = isDay || !['clear', 'partly', 'showers'].includes(known.icon) ? known.icon : `${known.icon}-night`;
  return { text: known.text, icon };
}
