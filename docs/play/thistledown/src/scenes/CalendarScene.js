// Season calendar: 4 x 7 month grid, today marked, past days crossed, today's weather and tomorrow's forecast.
// Villager birthdays (M3) get a cake; hover a day (or look at today) to read whose it is.
// T6: with a weather satellite up, world.forecast() days in this season show their weather icon too.
// M6: festival days get a pennant (festivalsIn(seasonKey) from data/festivals.js); hover reads name, hours, place.
import { drawPanel } from '../ui/frame.js';
import { drawText, measure } from '../gfx/font.js';
import { P } from '../gfx/palette.js';
import { SEASONS, SEASON_NAMES, WEEKDAYS, DAYS_PER_SEASON } from '../systems/Clock.js';
import { pointInRect } from '../core/util.js';
import { WEATHER } from '../systems/Weather.js';
import { drawWeatherIcon } from '../ui/HUD.js';
import { frameCell } from '../ui/ItemGrid.js';
import { drawHintBar } from '../ui/Tooltip.js';
import { marketDaysIn } from '../world/marketWorld.js'; // the Monday market by the bridge
import { panelIntro, panelOutro, closeScene } from '../ui/anim.js'; // P2-E

const CW = 30;
const CH = 24;
const SEASON_TINT = ['#7cc46a', '#f0c24a', '#d9803a', '#8fb7e0'];

// Villager data loads lazily so the calendar works before/without it.
let NPCS = null;
import('../data/npcs.js').then((m) => (NPCS = m.NPCS || null)).catch(() => {});

// Festival data (M6) loads lazily too, so the calendar never breaks if it is missing.
let FESTIVALS_MOD = null;
import('../data/festivals.js').then((m) => (FESTIVALS_MOD = m || null)).catch(() => {});

/** { day: { id, name, open, close, place } } for a season key (empty without festival data). */
export function festivalDays(seasonKey, mod = FESTIVALS_MOD) {
  let raw = null;
  try {
    raw = typeof mod?.festivalsIn === 'function' ? mod.festivalsIn(seasonKey) : null;
  } catch {
    raw = null;
  }
  const out = {};
  if (!raw || typeof raw !== 'object') return out;
  for (const [k, f] of Object.entries(raw)) {
    const d = Number(k);
    if (!(d >= 1 && d <= DAYS_PER_SEASON) || !f || typeof f !== 'object') continue;
    out[d] = { id: f.id, name: String(f.name || 'Festival'), open: f.open, close: f.close, place: f.place || '' };
  }
  return out;
}

/** '9am' / '4:30pm' from minutes past midnight. */
export function clockLabel(min) {
  if (!Number.isFinite(min)) return '';
  const h24 = Math.floor(min / 60) % 24;
  const m = Math.floor(min % 60);
  const h = h24 % 12 || 12;
  return `${h}${m ? `:${String(m).padStart(2, '0')}` : ''}${h24 < 12 ? 'am' : 'pm'}`;
}

/** 'Blossom Fair, 9am-4pm, Hollow Green' */
export function festivalLabel(f) {
  if (!f) return '';
  const hours = Number.isFinite(f.open) && Number.isFinite(f.close) ? `${clockLabel(f.open)}-${clockLabel(f.close)}` : '';
  return [f.name, hours, f.place].filter(Boolean).join(', ');
}

/** 6x7 festival pennant on a pole. */
export function drawPennant(ctx, x, y) {
  const f = (c, a, b, w, h) => {
    ctx.fillStyle = c;
    ctx.fillRect(x + a, y + b, w, h);
  };
  f(P.frameDark, 0, 0, 1, 7); // pole
  f('#d6534a', 1, 0, 4, 1);
  f('#d6534a', 1, 1, 5, 1);
  f('#f3d35b', 1, 2, 4, 1);
  f('#f3d35b', 1, 3, 2, 1);
}

/** { day: [shortName, …] } for a season key, from NPCS birthdays. */
export function birthdaysIn(seasonKey, npcs = NPCS) {
  const out = {};
  if (!npcs || typeof npcs !== 'object') return out;
  for (const [id, n] of Object.entries(npcs)) {
    const b = n?.birthday;
    if (!b || b.season !== seasonKey || !(b.day >= 1 && b.day <= DAYS_PER_SEASON)) continue;
    (out[b.day] ||= []).push(n.short || n.name || id);
  }
  return out;
}

/** 7x6 market stall: a striped awning over a counter. */
export function drawStall(ctx, x, y) {
  ctx.fillStyle = P.outline;
  ctx.fillRect(x, y, 7, 3);
  ctx.fillRect(x + 1, y + 3, 1, 3);
  ctx.fillRect(x + 5, y + 3, 1, 3);
  ctx.fillRect(x, y + 5, 7, 1);
  for (let i = 0; i < 5; i++) {
    ctx.fillStyle = i % 2 ? '#f4ead2' : '#c8473a';
    ctx.fillRect(x + 1 + i, y + 1, 1, 1);
  }
}

/** 7x6 birthday cake. */
export function drawCake(ctx, x, y) {
  const f = (c, a, b, w, h) => {
    ctx.fillStyle = c;
    ctx.fillRect(x + a, y + b, w, h);
  };
  f('#f3c83a', 3, 0, 1, 1); // flame
  f(P.parchment, 3, 1, 1, 1); // candle
  f('#e98aa0', 1, 2, 5, 1); // icing
  f('#f6e8d0', 0, 3, 7, 2); // sponge
  f('#c46a7a', 0, 4, 7, 1);
  f(P.frame, 0, 5, 7, 1); // plate
}

/** { day: weatherKey } for satellite-forecast days that fall in this season and year (world.forecast is optional). */
export function forecastDays(world, clock, season) {
  let list = null;
  try {
    list = typeof world?.forecast === 'function' ? world.forecast() : null;
  } catch {
    list = null;
  }
  const out = {};
  if (!Array.isArray(list) || !clock) return out;
  for (const f of list) {
    if (!f || !WEATHER[f.weather] || !(f.day >= 1 && f.day <= DAYS_PER_SEASON)) continue;
    const sameSeason = typeof f.season === 'string' ? f.season === SEASONS[season] : f.season === season;
    const sameYear = !Number.isFinite(f.year) || f.year === clock.year;
    if (sameSeason && sameYear) out[f.day] = f.weather;
  }
  return out;
}

export class CalendarScene {
  constructor(game, world) {
    this.game = game;
    this.world = world;
    this.opaque = false;
    this.t = 0;
  }

  update(dt, { blocked } = {}) {
    this.t += dt;
    if (blocked) return;
    const input = this.game.input;
    if (input.pressed('cancel') || input.pressed('pause') || input.confirmPressed() || input.mouse.clicked) closeScene(this.game, this);
  }

  render(ctx) {
    const g = this.game;
    ctx.fillStyle = 'rgba(18,12,24,0.5)';
    ctx.fillRect(0, 0, g.width, g.height);
    panelIntro(ctx, this); // P2-E: gentle slide + fade in
    const c = this.world.clock;
    const weeks = Math.ceil(DAYS_PER_SEASON / 7);
    const PW = 7 * CW + 24;
    const PH = 40 + 12 + weeks * CH + 44;
    const x = Math.round((g.width - PW) / 2);
    const y = Math.max(4, Math.round((g.height - PH) / 2) - 6);
    drawPanel(ctx, x, y, PW, PH, 'wood');

    const season = c ? c.season : 0;
    const tint = SEASON_TINT[season];
    ctx.fillStyle = tint;
    ctx.fillRect(x + 6, y + 6, PW - 12, 16);
    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    ctx.fillRect(x + 6, y + 21, PW - 12, 1);
    drawText(ctx, c ? `${SEASON_NAMES[season]}  -  Year ${c.year}` : 'Calendar', x + PW / 2, y + 11, { color: P.outline, align: 'center' });
    // Phase 1: today's luck, top right (a small star in the band's colour and its name)
    let luck = null;
    try {
      luck = typeof this.world?.todayLuck === 'function' ? this.world.todayLuck() : null;
    } catch {
      luck = null;
    }
    if (luck?.name) {
      const lx = x + PW - 10 - measure(luck.name) - 9;
      ctx.fillStyle = P.outline;
      ctx.fillRect(lx + 2, y + 9, 1, 7);
      ctx.fillRect(lx, y + 11, 5, 3);
      ctx.fillStyle = luck.color || P.goldDark;
      ctx.fillRect(lx + 2, y + 10, 1, 5);
      ctx.fillRect(lx + 1, y + 12, 3, 1);
      drawText(ctx, luck.name, x + PW - 10, y + 11, { color: P.outline, align: 'right' });
    }

    const gx = x + 12;
    const gy = y + 40;
    WEEKDAYS.forEach((d, i) => drawText(ctx, d, gx + i * CW + CW / 2, gy - 12, { color: P.frame, align: 'center' }));

    const today = c ? c.day : 1;
    const bdays = birthdaysIn(c ? SEASONS[season] : 'spring');
    const fests = festivalDays(c ? SEASONS[season] : 'spring');
    const markets = new Set(marketDaysIn(c ? SEASONS[season] : 'spring', { lanterns: this.world.lanternsLit?.() || 0 }));
    const mouse = this.game.input?.mouse;
    let hovered = null;
    const wToday = this.world.weather?.today;
    const wTomorrow = this.world.weather?.tomorrow;
    const ahead = forecastDays(this.world, c, season);
    for (let d = 1; d <= DAYS_PER_SEASON; d++) {
      const i = d - 1;
      const cx = gx + (i % 7) * CW;
      const cy = gy + Math.floor(i / 7) * CH;
      const isToday = d === today;
      drawPanel(ctx, cx + 1, cy + 1, CW - 2, CH - 2, isToday ? 'select' : 'slot');
      drawText(ctx, String(d), cx + 4, cy + 4, { color: d < today ? P.textSoft : P.text });
      if (d < today) {
        // soft cross-out for days gone by
        ctx.fillStyle = 'rgba(122,90,64,0.35)';
        for (let k = 0; k < CH - 8; k++) ctx.fillRect(cx + 6 + Math.round((k * (CW - 12)) / (CH - 8)), cy + 4 + k, 1, 1);
      }
      if (bdays[d]) drawCake(ctx, cx + 4, cy + CH - 9);
      if (fests[d]) drawPennant(ctx, cx + CW - 9, cy + 3);
      else if (markets.has(d)) drawStall(ctx, cx + CW - 10, cy + 4);
      if ((bdays[d] || fests[d] || markets.has(d)) && mouse && pointInRect(mouse.x, mouse.y, { x: cx, y: cy, w: CW, h: CH })) hovered = d;
      if (isToday && wToday) drawWeatherIcon(ctx, wToday, cx + CW - 16, cy + CH - 13);
      if (d > today + 1 && ahead[d]) {
        ctx.globalAlpha = 0.85;
        drawWeatherIcon(ctx, ahead[d], cx + CW - 16, cy + CH - 13);
        ctx.globalAlpha = 1;
      }
      if (d === today + 1 && wTomorrow) {
        ctx.globalAlpha = 0.85;
        drawWeatherIcon(ctx, wTomorrow, cx + CW - 16, cy + CH - 13);
        ctx.globalAlpha = 1;
      }
      if (isToday) {
        const pulse = Math.sin(this.t * 4) > 0 ? P.goldDark : P.frame;
        frameCell(ctx, cx + 1, cy + 1, CW - 2, CH - 2, pulse);
      }
    }

    // footer: today + forecast (tomorrow may be next season when today is the last day)
    const fy = gy + weeks * CH + 8;
    if (wToday) {
      drawWeatherIcon(ctx, wToday, gx, fy - 2);
      drawText(ctx, `Today: ${WEATHER[wToday]?.name || wToday}`, gx + 17, fy + 1, { color: P.text });
    }
    if (wTomorrow) {
      const tx = gx + 7 * CW - 2;
      drawText(ctx, `Tomorrow: ${WEATHER[wTomorrow]?.name || wTomorrow}`, tx - 17, fy + 1, { color: P.text, align: 'right' });
      drawWeatherIcon(ctx, wTomorrow, tx - 14, fy - 2);
    }
    const bdayDay = hovered != null ? (bdays[hovered] ? hovered : null) : bdays[today] ? today : null;
    const festDay = hovered != null ? (fests[hovered] ? hovered : null) : fests[today] ? today : null;
    const marketDay = !festDay && (hovered != null ? (markets.has(hovered) ? hovered : null) : markets.has(today) ? today : null);
    if (marketDay) {
      const text = marketDay === today && hovered == null ? 'Today: Market by the bridge, 8am-4pm' : `${SEASON_NAMES[season]} ${marketDay}: Market by the bridge, 8am-4pm`;
      drawText(ctx, fitLine(text, PW - 14), x + PW / 2, fy + 23, { color: '#2f6e4a', align: 'center' });
    }
    if (festDay) {
      const label = festivalLabel({ ...fests[festDay], place: this.world?.festivalPlace?.(fests[festDay].id) ?? fests[festDay].place });
      const text = festDay === today && hovered == null ? `Today: ${label}` : `${SEASON_NAMES[season]} ${festDay}: ${label}`;
      drawText(ctx, fitLine(text, PW - 14), x + PW / 2, fy + 23, { color: '#b23a2e', align: 'center' });
    }
    if (bdayDay) {
      const names = bdays[bdayDay].join(' & ');
      const label = bdayDay === today && hovered == null ? `Today is ${names}'s birthday!` : `${SEASON_NAMES[season]} ${bdayDay}: ${names}'s birthday`;
      drawText(ctx, label, x + PW / 2, fy + 13, { color: P.frame, align: 'center' });
    } else if (c && !(festDay && hovered != null)) drawText(ctx, c.dateLabel(), x + PW / 2, fy + 13, { color: P.textSoft, align: 'center' });

    if (g.top === this) drawHintBar(ctx, g, [['cancel', 'Close']]);
    panelOutro(ctx);
  }
}

function fitLine(text, w) {
  if (measure(text) <= w) return text;
  let t = text;
  while (t.length > 1 && measure(`${t}...`) > w) t = t.slice(0, -1);
  return `${t.trimEnd()}...`;
}
