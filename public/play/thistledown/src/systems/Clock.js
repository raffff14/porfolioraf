// Calendar + time of day. Pure logic.
export const SEASONS = ['spring', 'summer', 'fall', 'winter'];
export const SEASON_NAMES = ['Spring', 'Summer', 'Fall', 'Winter'];
export const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
export const DAYS_PER_SEASON = 28;
export const DAY_START = 360; // 6:00
export const PASS_OUT = 1560; // 2:00 the next morning

const int = (v, d) => (Number.isFinite(v) ? Math.floor(v) : d);

export class Clock {
  constructor(state = {}) {
    this.year = Math.max(1, int(state.year, 1));
    this.season = Math.min(3, Math.max(0, int(state.season, 0)));
    this.day = Math.min(DAYS_PER_SEASON, Math.max(1, int(state.day, 1)));
    this.minutes = Math.min(PASS_OUT, Math.max(DAY_START, Number.isFinite(state.minutes) ? state.minutes : DAY_START));
    this.passedOutReported = this.minutes >= PASS_OUT;
  }

  get seasonKey() {
    return SEASONS[this.season];
  }

  get weekday() {
    return (this.day - 1) % 7;
  }

  /** Advance by game minutes. Clamps at PASS_OUT; passedOut is true only on the call that reaches it. */
  advance(gameMinutes) {
    if (!(gameMinutes > 0)) return { tenMinuteTicks: 0, passedOut: false };
    const before = this.minutes;
    this.minutes = Math.min(PASS_OUT, this.minutes + gameMinutes);
    const tenMinuteTicks = Math.floor(this.minutes / 10) - Math.floor(before / 10);
    let passedOut = false;
    if (this.minutes >= PASS_OUT && !this.passedOutReported) {
      this.passedOutReported = true;
      passedOut = true;
    }
    return { tenMinuteTicks, passedOut };
  }

  nextDay() {
    let seasonChanged = false;
    let yearChanged = false;
    this.day += 1;
    if (this.day > DAYS_PER_SEASON) {
      this.day = 1;
      this.season += 1;
      seasonChanged = true;
      if (this.season > 3) {
        this.season = 0;
        this.year += 1;
        yearChanged = true;
      }
    }
    this.minutes = DAY_START;
    this.passedOutReported = false;
    return { seasonChanged, yearChanged };
  }

  timeLabel() {
    const m = Math.floor(this.minutes / 10) * 10;
    const h = Math.floor(m / 60) % 24;
    const mm = String(m % 60).padStart(2, '0');
    const h12 = h % 12 || 12;
    return `${h12}:${mm} ${h < 12 ? 'am' : 'pm'}`;
  }

  dateLabel() {
    return `${SEASON_NAMES[this.season]} ${this.day}, Year ${this.year}`;
  }

  shortDate() {
    return `${WEEKDAYS[this.weekday]} ${this.day}`;
  }

  /** 0 (full day) … ~0.82 (deep night). Piecewise linear: 17:30 → 0, 19:30 → 0.45, 21:00 → 0.82. */
  darkness() {
    const m = this.minutes;
    if (m <= 1050) return 0;
    if (m <= 1170) return ((m - 1050) / 120) * 0.45;
    if (m <= 1260) return 0.45 + ((m - 1170) / 90) * 0.37;
    return 0.82;
  }

  serialize() {
    return { year: this.year, season: this.season, day: this.day, minutes: Math.round(this.minutes * 100) / 100 };
  }

  static from(obj) {
    return new Clock(obj || {});
  }
}

/** The calendar date after (year, season, day). */
export function nextDate(year, season, day) {
  if (day < DAYS_PER_SEASON) return { year, season, day: day + 1 };
  if (season < 3) return { year, season: season + 1, day: 1 };
  return { year: year + 1, season: 0, day: 1 };
}
