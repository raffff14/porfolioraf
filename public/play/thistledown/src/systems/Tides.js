// Tides at Wendmouth Strand: two highs and two lows a day, each tide about 50 minutes later than the day before
// (a lunar-ish 12 h 25 min cycle). Pure logic: (day index, minutes of the game day) in, tide out.
// The game day runs 6:00 -> 2:00 (minutes 360..1560), so every day has at least one low tide while you are awake.

export const TIDE_PERIOD = 745; // minutes from one low water to the next
export const TIDE_DRIFT = 50; // minutes later each day
export const LOW_BELOW = -0.3; // water level (-1 low water .. +1 high water) under which the flats are dry

/** Minutes of the day (on day `day`) of a reference low water; others follow every TIDE_PERIOD. */
export function lowWaterAt(day) {
  return 410 + ((((day | 0) * TIDE_DRIFT) % TIDE_PERIOD) + TIDE_PERIOD) % TIDE_PERIOD;
}

/** Water level -1 (dead low) .. +1 (full high). */
export function tideLevel(day, minutes) {
  return -Math.cos((2 * Math.PI * (minutes - lowWaterAt(day))) / TIDE_PERIOD);
}

/** 'low' or 'high' right now. */
export function tideAt(day, minutes) {
  return tideLevel(day, minutes) < LOW_BELOW ? 'low' : 'high';
}

/** Which low tide this is (stable for the whole low-water window): `${day}:${n}`. Null at high tide. */
export function lowTideKey(day, minutes) {
  if (tideAt(day, minutes) !== 'low') return null;
  return `${day | 0}:${Math.round((minutes - lowWaterAt(day)) / TIDE_PERIOD)}`;
}

/** Low-water windows of a game day as [{ from, to }] in minutes (clipped to 6:00..2:00), for the tide board. */
export function lowWindows(day, from = 360, to = 1560) {
  const out = [];
  let cur = null;
  for (let m = from; m <= to; m += 5) {
    const low = tideAt(day, m) === 'low';
    if (low && !cur) cur = { from: m, to: m };
    if (low) cur.to = m;
    if (!low && cur) {
      out.push(cur);
      cur = null;
    }
  }
  if (cur) out.push(cur);
  return out;
}
