// Phase 2: villager-to-villager moments. When two villagers with a tie (src/data/ties.js) stand near each other
// on the player's map, a short exchange plays in speech bubbles over their heads: friends laugh, rivals bicker.
// Purely cosmetic - no friendship points, no pathing changes. Picking is deterministic (pair, day, count).
import { hashString, TILE } from '../core/util.js';
import { tieBetween, pairKey } from '../data/ties.js';
import { CHAT_FALLBACK, CHAT_WEATHER } from '../data/gossip.js';
import { drawText, measure } from '../gfx/font.js';
import { P } from '../gfx/palette.js';

export const CHAT = {
  range: TILE * 3, // feet-to-feet distance to start chatting
  breakRange: TILE * 5, // walk further apart than this and the exchange stops
  lineSec: 2.4, // real seconds each bubble stays up
  gapSec: 0.35, // pause between bubbles
  pairCooldown: 240, // game minutes before the same two chat again
  mapCooldown: 9, // real seconds between new exchanges on one map
  maxActive: 2,
};

/** Tied pairs standing close together among the given villagers (same map, visible, at least one standing still). */
export function chatPairs(villagers, { range = CHAT.range, view = null } = {}) {
  const vs = villagers.filter((v) => !v.hidden && v.map && (!view || (v.x >= view.x && v.x <= view.x + view.w && v.y >= view.y && v.y <= view.y + view.h)));
  const out = [];
  for (let i = 0; i < vs.length; i++) {
    for (let j = i + 1; j < vs.length; j++) {
      const a = vs[i];
      const b = vs[j];
      if (a.map !== b.map || (a.moving && b.moving)) continue;
      const tie = tieBetween(a.id, b.id);
      if (!tie || Math.hypot(a.x - b.x, a.y - b.y) > range) continue;
      out.push({ a: a.id === tie.a ? a : b, b: a.id === tie.a ? b : a, tie, key: pairKey(a.id, b.id) });
    }
  }
  return out;
}

/** The exchange a tied pair has today: [{ who: villagerId, text }]. n = how many they've already had today. */
export function pickExchange(tie, { day = 0, n = 0, weather = null } = {}) {
  const h = hashString(`chat:${tie.a}|${tie.b}:${day}:${n}`);
  const wx = CHAT_WEATHER[weather];
  let ex;
  if (wx && (tie.kind === 'friend' || tie.kind === 'crush') && h % 3 === 0) ex = wx;
  else {
    const own = tie.chat || [];
    const pool = n < own.length ? own : [...own, ...(CHAT_FALLBACK[tie.kind] || [])];
    ex = pool[(h >>> 3) % pool.length];
  }
  return ex.map(([side, text]) => ({ who: side === 'a' ? tie.a : tie.b, text }));
}

/** Runtime: which exchanges are playing on the current map. */
export class VillagerChat {
  constructor() {
    this.active = []; // { key, a, b, lines, i, t }
    this.counts = {}; // `${day}:${key}` -> exchanges so far today
    this.lastAt = {}; // key -> absolute game minute of the last exchange
    this.cool = 0;
    this.mapId = null;
  }

  /** dt real seconds; view = camera rect in world pixels { x, y, w, h }. */
  update(dt, world, view = null) {
    const map = world.map?.id;
    if (map !== this.mapId) {
      this.active = [];
      this.mapId = map;
      this.cool = CHAT.mapCooldown / 3;
    }
    for (const c of this.active) c.t += dt;
    this.active = this.active.filter((c) => {
      if (c.a.hidden || c.b.hidden || c.a.map !== map || c.b.map !== map) return false;
      if (Math.hypot(c.a.x - c.b.x, c.a.y - c.b.y) > CHAT.breakRange) return false;
      while (c.i < c.lines.length && c.t >= CHAT.lineSec + CHAT.gapSec) {
        c.t -= CHAT.lineSec + CHAT.gapSec;
        c.i++;
      }
      return c.i < c.lines.length;
    });
    this.cool = Math.max(0, this.cool - dt);
    if (this.cool > 0 || this.active.length >= CHAT.maxActive || !map) return;
    const day = world.dayIndex?.() || 0;
    const now = day * 1440 + (world.clock?.minutes || 0);
    const busy = new Set(this.active.flatMap((c) => [c.a.id, c.b.id]));
    for (const p of chatPairs(world.npcs?.on?.(map) || [], { view })) {
      if (busy.has(p.a.id) || busy.has(p.b.id)) continue;
      if (now - (this.lastAt[p.key] ?? -1e9) < CHAT.pairCooldown) continue;
      const ck = `${day}:${p.key}`;
      const n = this.counts[ck] || 0;
      this.counts[ck] = n + 1;
      this.lastAt[p.key] = now;
      this.active.push({ key: p.key, a: p.a, b: p.b, lines: pickExchange(p.tie, { day, n, weather: world.weather?.today }), i: 0, t: 0 });
      this.cool = CHAT.mapCooldown;
      return;
    }
  }

  /** The bubbles to show now: [{ v, text, alpha }]. */
  bubbles() {
    const out = [];
    for (const c of this.active) {
      const line = c.lines[c.i];
      if (!line || c.t > CHAT.lineSec) continue;
      const v = line.who === c.a.id ? c.a : c.b;
      out.push({ v, text: line.text, alpha: Math.min(1, c.t / 0.12, (CHAT.lineSec - c.t) / 0.25) });
    }
    return out;
  }

  /** Speech bubbles over the speakers' heads, in screen space (call after lighting so they read at night). */
  draw(ctx, cam, vw = Infinity) {
    for (const b of this.bubbles()) drawSpeechBubble(ctx, b.v.x - cam.x, b.v.y - 30 - cam.y, b.text, b.alpha, vw);
  }
}

/** A small parchment-white bubble with an outline and a tail pointing down at (x, y). Same look as the talk prompt. */
export function drawSpeechBubble(ctx, x, y, text, alpha = 1, vw = Infinity) {
  const w = measure(text) + 8;
  const h = 13;
  let bx = Math.round(x - w / 2);
  if (vw !== Infinity) bx = Math.max(2, Math.min(vw - w - 2, bx));
  const tx = Math.max(bx + 3, Math.min(bx + w - 4, Math.round(x)));
  const by = Math.round(y - h - 2);
  ctx.save();
  ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
  ctx.fillStyle = P.outline;
  ctx.fillRect(bx + 1, by, w - 2, h);
  ctx.fillRect(bx, by + 1, w, h - 2);
  ctx.fillRect(tx - 2, by + h, 5, 1); // tail
  ctx.fillRect(tx - 1, by + h + 1, 3, 1);
  ctx.fillRect(tx, by + h + 2, 1, 1);
  ctx.fillStyle = P.white;
  ctx.fillRect(bx + 1, by + 1, w - 2, h - 2);
  ctx.fillRect(tx - 1, by + h - 1, 3, 2);
  ctx.fillRect(tx, by + h + 1, 1, 1);
  drawText(ctx, text, bx + 4, by + 3, { color: P.text });
  ctx.restore();
}
