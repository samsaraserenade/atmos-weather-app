# Weather

Your weather as a small printed world, for [Atmos](https://github.com/samsaraserenade/atmos-desktop).

![Weather in Atmos](.github/screenshot.webp)

**Pixel art by [Aaditya Chowdhury](https://x.com/AadiChowdhury7)**, from [chatcn](https://chatcn.dev/docs/components/pixel-weather).

- Drag anywhere on the picture to move through the day
- The days ahead are at the bottom: click one to see it
- Double-click or press Esc to come back to now, or just leave it alone for a minute
- Fills a window of any shape
- Sits on your taskbar with a small piece of the picture: turn it on in Settings → Extensions → Weather
- The moon is the real one for each night
- Add places, and choose °C or °F, with a right click

Weather is sandboxed. It only talks to [Open-Meteo](https://open-meteo.com), for forecasts and for finding places.

## Install

Needs Atmos 2.0.20 or newer. Download `weather-<version>.atmos` from the latest release and open it.

## License

GPL-3.0, except the picture: `src/print/` and `store/banner.png` are © Aaditya Chowdhury under the [chatcn License](https://chatcn.dev/docs/license) and are not open source (`src/print/LICENSE`). You may combine this GPL code with that picture and pass Weather on as a whole.

Forecasts by Open-Meteo (CC BY 4.0).
