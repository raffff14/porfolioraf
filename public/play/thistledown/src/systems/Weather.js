// Daily weather: deterministic per save seed + date, with a one-day forecast. Pure logic.
import { mulberry32, hashString } from '../core/util.js';
import { SEASONS, nextDate } from './Clock.js';

export const WEATHER = {
  sunny: { name: 'Sunny', waters: false, light: 0 },
  cloudy: { name: 'Cloudy', waters: false, light: 0.15 },
  rain: { name: 'Rain', waters: true, light: 0.3 },
  storm: { name: 'Storm', waters: true, light: 0.45 },
  wind: { name: 'Windy', waters: false, light: 0 },
  fog: { name: 'Fog', waters: false, light: 0.2 },
  snow: { name: 'Snow', waters: true, light: 0.2 },
};

/** Weights per season index (percent). */
export const WEATHER_ODDS = [
  { sunny: 50, cloudy: 15, rain: 25, storm: 5, wind: 5 },
  { sunny: 55, cloudy: 10, rain: 15, storm: 15, wind: 5 },
  { sunny: 45, cloudy: 15, rain: 20, storm: 5, wind: 10, fog: 5 },
  { sunny: 40, cloudy: 20, snow: 30, fog: 10 },
];

function seasonIndex(season) {
  if (typeof season === 'string') return Math.max(0, SEASONS.indexOf(season));
  return Math.min(3, Math.max(0, season | 0));
}

export function rollWeather(seed, year, season, day) {
  if (day === 1) return 'sunny';
  const s = seasonIndex(season);
  const rng = mulberry32(hashString(`weather|${seed}|${year}|${s}|${day}`));
  const odds = WEATHER_ODDS[s];
  const total = Object.values(odds).reduce((a, b) => a + b, 0);
  let r = rng() * total;
  for (const [type, w] of Object.entries(odds)) {
    if (r < w) return type;
    r -= w;
  }
  return 'sunny';
}

export class WeatherState {
  constructor(state = {}) {
    this.today = WEATHER[state.today] ? state.today : 'sunny';
    this.tomorrow = WEATHER[state.tomorrow] ? state.tomorrow : 'sunny';
  }

  /** Call after clock.nextDay(): tomorrow becomes today, and a new forecast is rolled for the clock's next day. */
  advance(seed, clock) {
    this.today = this.tomorrow;
    const n = nextDate(clock.year, clock.season, clock.day);
    this.tomorrow = rollWeather(seed, n.year, n.season, n.day);
    return this;
  }

  get info() {
    return WEATHER[this.today];
  }

  serialize() {
    return { today: this.today, tomorrow: this.tomorrow };
  }

  static from(obj) {
    return new WeatherState(obj || {});
  }

  /** Fresh state for the clock's current date (today) and its forecast. */
  static initial(seed, clock) {
    const n = nextDate(clock.year, clock.season, clock.day);
    return new WeatherState({
      today: rollWeather(seed, clock.year, clock.season, clock.day),
      tomorrow: rollWeather(seed, n.year, n.season, n.day),
    });
  }
}
