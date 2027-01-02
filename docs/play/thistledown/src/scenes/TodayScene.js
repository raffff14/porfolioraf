// Phase 1: the morning "Today" card. Shown each morning after the night's notes (PlayScene.morning() calls
// showTodayCard). Short and skimmable: date and weather (+ tomorrow), the day's luck and its sign at the window,
// birthdays, festivals today/tomorrow, the most urgent request, and one or two things worth doing today.
// buildTodayCard(world) is pure (reads the world, changes nothing) so it can be tested without a canvas.
import { drawPanel } from '../ui/frame.js';
import { drawText, wrap, LINE_HEIGHT } from '../gfx/font.js';
import { P } from '../gfx/palette.js';
import { SEASONS, SEASON_NAMES, WEEKDAYS, nextDate } from '../systems/Clock.js';
import { WEATHER } from '../systems/Weather.js';
import { festivalOn, FESTIVALS } from '../data/festivals.js';
import { NPCS } from '../data/npcs.js';
import { ITEMS } from '../data/items.js';
import { BUILDINGS } from '../data/animals.js';
import { PASTURE } from '../data/pasture.js';
import { drawWeatherIcon } from '../ui/HUD.js';
import { drawHintBar } from '../ui/Tooltip.js';
import { uiSound } from '../ui/sounds.js';
import { clockLabel, drawCake, drawPennant } from './CalendarScene.js';

const SEASON_TINT = ['#7cc46a', '#f0c24a', '#d9803a', '#8fb7e0'];
const ROW_DELAY = 0.07; // rows fade in one after another
const INPUT_GUARD = 0.25; // seconds before a key closes the card (the key that closed the notes must not)

/** Call a world method that may be missing (stub worlds in tests); undefined on error. */
function call(world, name, ...args) {
  const fn = world?.[name];
  if (typeof fn !== 'function') return undefined;
  try {
    return fn.apply(world, args);
  } catch {
    return undefined;
  }
}

const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
const nameOf = (npcs, id) => npcs[id]?.short || npcs[id]?.name || id;
const andList = (names) => (names.length <= 1 ? names.join('') : `${names.slice(0, -1).join(', ')} & ${names[names.length - 1]}`);

function birthdaysOn(npcs, seasonKey, day) {
  return Object.keys(npcs).filter((id) => npcs[id]?.birthday?.season === seasonKey && npcs[id].birthday.day === day);
}

/** The open request or quest with the nearest deadline (daily requests first on a tie), or a board request. */
function urgentRequest(world) {
  const log = call(world, 'questLog') || [];
  const open = log.filter((q) => q && q.state === 'active' && !q.hidden && q.daysLeft != null && q.daysLeft >= 0);
  const rank = { daily: 0, side: 1, weekly: 2, seasonal: 3 };
  open.sort((a, b) => a.daysLeft - b.daysLeft || (rank[a.kind] ?? 1) - (rank[b.kind] ?? 1));
  const q = open[0];
  if (q) {
    const when = q.daysLeft === 0 ? 'due today!' : q.daysLeft === 1 ? 'due tomorrow' : `due ${q.due}`;
    const goal = q.objectives?.find((o) => !o.done)?.label || q.label || '';
    return { id: q.id, text: `${q.title}: ${goal}${goal ? ' - ' : ''}${when}`, urgent: q.daysLeft <= 1 };
  }
  const board = call(world, 'boardRequests') || [];
  return board.length ? { id: null, text: board[0], urgent: false } : null;
}

/** Animals of a building that will eat hay tonight: the ones that won't be out on the grass today (Phase 3). */
function hayEaters(world, building) {
  const list = world.herd.list.filter((a) => a.def?.building === building);
  const grazing = call(world, 'grazingWeather') && call(world, 'letsOut', building) && call(world, 'pastureGround', building)?.size > 0;
  return grazing ? list.filter((a) => a.age < PASTURE.settle).length : list.length;
}

/** Things worth doing today, read from real state, most pressing first. */
export function todayTips(world) {
  const tips = [];
  const herd = world?.herd;
  const built = (b) => call(world, 'isBuilt', b) !== false;
  // animals: not enough hay for tonight, eggs waiting, milk/wool ready
  if (herd?.list?.length) {
    for (const b of Object.keys(BUILDINGS)) {
      const n = hayEaters(world, b);
      const hay = herd.hay?.[b] ?? 0;
      if (n && built(b) && hay < n) tips.push({ kind: 'hay', text: `Top up the hay in the ${BUILDINGS[b].name.toLowerCase()}: ${plural(n, 'animal')}, only ${hay} hay in the trough.` });
    }
    const eggs = (herd.eggs || []).reduce((s, e) => s + (e.qty || 0), 0);
    if (eggs) tips.push({ kind: 'eggs', text: `${plural(eggs, 'egg')} waiting in the nest boxes.` });
    const ready = herd.list.filter((a) => a.ready && a.def?.tool);
    if (ready.length) tips.push({ kind: 'animals', text: `${andList(ready.slice(0, 3).map((a) => a.name))} ${ready.length === 1 ? 'is' : 'are'} ready for the ${ITEMS[ready[0].def.tool]?.name?.toLowerCase() || 'pail'}.` });
  }
  // crops: ripe, then thirsty (only when it isn't raining)
  let soil = [];
  try {
    soil = world?.farming?.soilIn?.('farm') || [];
  } catch {
    soil = [];
  }
  soil = soil.filter((e) => e?.soil?.crop && !e.soil.crop.dead);
  const ripe = soil.filter((e) => e.soil.crop.ready).length;
  if (ripe) tips.push({ kind: 'crops', text: `${plural(ripe, 'crop')} ${ripe === 1 ? 'is' : 'are'} ready to harvest on the farm.` });
  const raining = !!WEATHER[world?.weather?.today]?.waters;
  const dry = raining ? 0 : soil.filter((e) => !e.soil.crop.ready && !e.soil.watered).length;
  if (dry) tips.push({ kind: 'water', text: `${plural(dry, 'crop')} could use a drink before the sun gets high.` });
  // machines and kilns with something finished
  const machines = Object.values(world?.factory?.machines || {}).filter((m) => m?.output?.length).length;
  const now = call(world, 'absMinutes');
  const kilns = (world?.mapState?.placedOfType?.('smelting_kiln') || []).filter((k) => k.data?.bar && now != null && now >= k.data.readyAt).length;
  if (machines + kilns) tips.push({ kind: 'machines', text: `${plural(machines + kilns, 'machine')} finished overnight and ${machines + kilns === 1 ? 'is' : 'are'} waiting to be emptied.` });
  // the woods on a lucky day
  const luck = call(world, 'todayLuck');
  const wood = world?.maps?.get?.('hearthwood');
  const forage = wood ? wood.objects.filter((o) => o.type === 'forage').length : 0;
  if (luck?.score > 0 && forage) tips.push({ kind: 'forage', text: `Hearthwood is thick with forage this morning (${forage} finds).` });
  else if (luck?.score > 0) tips.push({ kind: 'luck', text: 'A lucky day: try a cast for treasure or a dig spot.' });
  return tips;
}

/**
 * Everything on the card, as data. Pure: reads the world, changes nothing.
 * { title, rows: [{ kind, icon, text, color? }] } (kind: weather | luck | birthday | festival | request | tip)
 */
export function buildTodayCard(world) {
  const c = world?.clock;
  const npcs = world?.npcData || NPCS;
  const seasonKey = c ? SEASONS[c.season] : 'spring';
  const rows = [];
  const title = c ? `${WEEKDAYS[c.weekday ?? (c.day - 1) % 7]}, ${SEASON_NAMES[c.season]} ${c.day} - Year ${c.year}` : 'Today';

  const wt = world?.weather?.today;
  const wm = world?.weather?.tomorrow;
  if (wt) rows.push({ kind: 'weather', icon: wt, text: `${WEATHER[wt]?.name || wt} today. Tomorrow: ${WEATHER[wm]?.name || 'unknown'}.` });

  const luck = call(world, 'todayLuck');
  if (luck) rows.push({ kind: 'luck', icon: 'star', luck: luck.id, color: luck.color, text: `Luck: ${luck.name}. ${luck.sign} ${luck.advice}`.trim() });

  if (c) {
    const today = birthdaysOn(npcs, seasonKey, c.day);
    if (today.length) rows.push({ kind: 'birthday', icon: 'cake', ids: today, text: `It's ${andList(today.map((id) => nameOf(npcs, id)))}'s birthday! A gift today means a lot.` });
    const n = nextDate(c.year, c.season, c.day);
    const soon = birthdaysOn(npcs, SEASONS[n.season], n.day);
    if (soon.length) rows.push({ kind: 'birthday', icon: 'cake', ids: soon, tomorrow: true, text: `Tomorrow is ${andList(soon.map((id) => nameOf(npcs, id)))}'s birthday.` });

    const lanterns = call(world, 'lanternsLit') ?? 0;
    const fToday = festivalOn(seasonKey, c.day, { lanterns });
    if (fToday) {
      const f = FESTIVALS[fToday];
      rows.push({ kind: 'festival', icon: 'pennant', id: fToday, text: `Today: ${f.name} at ${world?.festivalPlace?.(fToday) ?? f.place}, ${clockLabel(f.open)}-${clockLabel(f.close)}.` });
    }
    const fNext = festivalOn(SEASONS[n.season], n.day, { lanterns });
    if (fNext) rows.push({ kind: 'festival', icon: 'pennant', id: fNext, tomorrow: true, text: `Tomorrow: ${FESTIVALS[fNext].name}. Get ready today!` });
  }

  const req = urgentRequest(world);
  if (req) rows.push({ kind: 'request', icon: 'note', id: req.id, color: req.urgent ? '#b23a2e' : null, text: req.text });

  const tips = todayTips(world).slice(0, 2);
  for (const t of tips) rows.push({ kind: 'tip', icon: 'leaf', tip: t.kind, text: t.text });
  if (!tips.length) rows.push({ kind: 'tip', icon: 'leaf', tip: 'free', text: 'Nothing pressing. A fine day to explore or say hello in the village.' });
  return { title, season: c ? c.season : 0, rows };
}

/** Push the card, after the morning notes if they are showing. Respects settings.data.morningCard === false. */
export function showTodayCard(game, world) {
  if (!game || game.settings?.data?.morningCard === false) return null;
  const open = () => game.push(new TodayScene(game, world));
  const top = game.top;
  if (top && top !== game.scenes?.[0] && 'onClose' in top && !top.closed) {
    const prev = top.onClose;
    top.onClose = (...a) => {
      prev?.(...a);
      open();
    };
    return 'queued';
  }
  open();
  return 'shown';
}

// ---- small code-drawn icons --------------------------------------------------------------------
function drawStar(ctx, x, y, color) {
  const px = (a, b, w = 1, h = 1) => ctx.fillRect(x + a, y + b, w, h);
  ctx.fillStyle = P.outline;
  px(4, 0, 1, 1); px(3, 1, 3, 1); px(0, 3, 9, 1); px(1, 4, 7, 1); px(2, 5, 5, 1); px(1, 6, 3, 2); px(5, 6, 3, 2); px(0, 8, 2, 1); px(7, 8, 2, 1);
  ctx.fillStyle = color;
  px(4, 1, 1, 1); px(3, 2, 3, 1); px(1, 3, 7, 1); px(2, 4, 5, 1); px(3, 5, 3, 1); px(2, 6, 1, 1); px(6, 6, 1, 1);
  ctx.fillStyle = '#fff6d8';
  px(4, 2, 1, 1);
}

function drawNote(ctx, x, y, urgent) {
  ctx.fillStyle = P.frame;
  ctx.fillRect(x, y, 8, 9);
  ctx.fillStyle = '#f6ecd4';
  ctx.fillRect(x + 1, y + 1, 6, 7);
  ctx.fillStyle = urgent ? '#b23a2e' : '#9a8a70';
  for (let i = 0; i < 3; i++) ctx.fillRect(x + 2, y + 2 + i * 2, 4 - (i === 2 ? 2 : 0), 1);
  ctx.fillStyle = '#d6534a';
  ctx.fillRect(x + 3, y - 1, 2, 2); // pin
}

function drawLeaf(ctx, x, y) {
  const f = (c, a, b, w, h) => {
    ctx.fillStyle = c;
    ctx.fillRect(x + a, y + b, w, h);
  };
  f('#2f6a34', 3, 1, 4, 1);
  f('#2f6a34', 1, 2, 7, 4);
  f('#5aa84a', 2, 2, 5, 3);
  f('#8ccb63', 3, 3, 2, 1);
  f('#2f6a34', 0, 6, 3, 1);
}

export class TodayScene {
  constructor(game, world) {
    this.game = game;
    this.world = world;
    this.opaque = false;
    this.t = 0;
    this.card = buildTodayCard(world);
    this.closed = false;
    this.layout = null;
    uiSound(game, 'ui_open');
  }

  close() {
    if (this.closed) return;
    this.closed = true;
    uiSound(this.game, 'ui_close');
    this.game.pop(this);
  }

  update(dt, { blocked } = {}) {
    this.t += dt;
    if (blocked || this.t < INPUT_GUARD) return;
    const input = this.game.input;
    if (!input) return;
    const anyKey = (input.keyEdges?.size || 0) > 0;
    if (anyKey || input.confirmPressed?.() || input.pressed?.('cancel') || input.pressed?.('pause') || input.mouse?.clicked || input.mouse?.rightClicked) this.close();
  }

  /** Wrapped rows for a text width (cached per width). */
  rowsFor(textW) {
    if (this.layout?.w === textW) return this.layout.rows;
    const rows = this.card.rows.map((r) => ({ ...r, lines: wrap(r.text, textW) }));
    this.layout = { w: textW, rows };
    return rows;
  }

  render(ctx) {
    const g = this.game;
    const appear = Math.min(1, this.t / 0.25);
    ctx.fillStyle = `rgba(18,12,24,${(0.45 * appear).toFixed(3)})`;
    ctx.fillRect(0, 0, g.width, g.height);

    const PW = Math.min(g.width - 16, 300);
    const textW = PW - 44;
    const rows = this.rowsFor(textW);
    const bodyH = rows.reduce((h, r) => h + r.lines.length * LINE_HEIGHT + 5, 0);
    const PH = Math.min(g.height - 24, 34 + bodyH + 10);
    const x = Math.round((g.width - PW) / 2);
    const y = Math.round(Math.max(4, (g.height - PH) / 2 - 8) - (1 - appear) ** 2 * 14); // settles down into place
    drawPanel(ctx, x, y, PW, PH, 'wood');

    const tint = SEASON_TINT[this.card.season] || SEASON_TINT[0];
    ctx.fillStyle = tint;
    ctx.fillRect(x + 6, y + 6, PW - 12, 16);
    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    ctx.fillRect(x + 6, y + 21, PW - 12, 1);
    drawText(ctx, 'Good morning!', x + 12, y + 11, { color: P.outline });
    drawText(ctx, this.card.title, x + PW - 12, y + 11, { color: P.outline, align: 'right' });

    let ry = y + 30;
    const bottom = y + PH - 6;
    rows.forEach((r, i) => {
      const a = Math.max(0, Math.min(1, (this.t - 0.1 - i * ROW_DELAY) / 0.2));
      const h = r.lines.length * LINE_HEIGHT;
      if (ry + Math.min(h, LINE_HEIGHT) > bottom) return;
      ctx.globalAlpha = a;
      const ix = x + 12;
      const iy = ry - 1 + Math.round((1 - a) * 3);
      if (r.kind === 'weather') drawWeatherIcon(ctx, r.icon, ix - 2, iy - 2);
      else if (r.kind === 'luck') {
        const bob = r.luck === 'golden' ? Math.round(Math.sin(this.t * 5)) : 0;
        drawStar(ctx, ix, iy + bob, r.color || P.goldDark);
        if (r.luck === 'golden' && Math.sin(this.t * 7) > 0.4) {
          ctx.fillStyle = '#fff6d8';
          ctx.fillRect(ix + 10, iy - 1, 1, 1);
          ctx.fillRect(ix - 2, iy + 7, 1, 1);
        }
      } else if (r.kind === 'birthday') drawCake(ctx, ix + 1, iy + 2);
      else if (r.kind === 'festival') drawPennant(ctx, ix + 2, iy + 1);
      else if (r.kind === 'request') drawNote(ctx, ix, iy + 1, r.color === '#b23a2e');
      else drawLeaf(ctx, ix, iy + 1);
      r.lines.forEach((line, k) => {
        if (ry + k * LINE_HEIGHT + LINE_HEIGHT > bottom + 2) return;
        const first = k === 0 && r.kind === 'luck';
        drawText(ctx, line, x + 30, ry + k * LINE_HEIGHT + Math.round((1 - a) * 3), { color: first || r.kind === 'request' ? r.color || P.text : P.text });
      });
      ctx.globalAlpha = 1;
      ry += h + 5;
    });

    if (g.top === this && this.t >= INPUT_GUARD) drawHintBar(ctx, g, [['interact', 'Start the day']]);
  }
}
