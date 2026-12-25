// The moon as it is on a day, worked out here: nothing is asked for it.

const DAY = 86400_000, J2000 = Date.UTC(2000, 0, 1, 12);
const sin = degrees => Math.sin(degrees * Math.PI / 180);

/** How far round from the sun the moon is at `time` (ms), in degrees: 0 new, 90 the first quarter, 180 full, 270 the last (to about half a degree). */
export function moonAngle(time) {
  const d = (time - J2000) / DAY;
  const from = 297.8502 + 12.19074912 * d, sun = 357.5291 + 0.98560028 * d, moon = 134.9634 + 13.06499295 * d; // the mean angle, and how far along their orbits
  const angle = from + 6.289 * sin(moon) - 2.1 * sin(sun) + 1.274 * sin(2 * from - moon) + 0.658 * sin(2 * from) + 0.214 * sin(2 * moon) + 0.11 * sin(from);
  return ((angle % 360) + 360) % 360;
}
