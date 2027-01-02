// Fishing (M4): pushed over PlayScene when you use the rod facing water. Phases:
//   cast   - the bobber arcs from the rod tip to the water tile and splashes down
//   wait   - it floats; small nibbles; pressing now reels in empty
//   bite   - "!" over the bobber: press within HOOK_WINDOW to set the hook, or it gets away
//   fight  - the reel fight (systems/Fishing.js ReelFight): HOLD to reel. Keep the tension needle inside the safe
//            band to bring the fish in; too tight snaps the line, too slack lets it shake the hook
//   result - a card: the fish (size, quality, record) or what went wrong
// The bobber and line are drawn in world space using the PlayScene underneath (its camera); the gauge is screen UI.
// World members are optional: world.hookFish / landFish / useBait / fishingBandBonus / rng.
import { drawPanel } from '../ui/frame.js';
import { drawText, measure, wrap, LINE_HEIGHT } from '../gfx/font.js';
import { P } from '../gfx/palette.js';
import { drawHintBar, GOOD, BAD } from '../ui/Tooltip.js';
import { drawItemIcon } from '../gfx/icons.js';
import { ITEMS } from '../data/items.js';
import { ReelFight, biteDelay, fishSize, catchQuality, fishData, HOOK_WINDOW } from '../systems/Fishing.js';
import { drawLegendShadow } from '../gfx/legendIcons.js'; // Phase 4
import * as fishingArt from '../gfx/fishing.js';

const CAST_TIME = 0.45;
const SPLASH_TIME = 0.5;
const NOTHING_WAIT = 2.2; // seconds before "nothing's biting" when no fish can bite here
const AMBER = '#c88a1e';
const WATER = '#2f6fa8';

/** Where the rod tip is, relative to the player's feet, per facing. */
const ROD_TIP = { right: [11, -19], left: [-11, -19], up: [5, -26], down: [6, -11] };

export class FishingScene {
  /** opts: { tx, ty, water } — the water tile in front of the player and its kind ('pond' | 'river' | 'lake'). */
  constructor(game, world, { tx = 0, ty = 0, water = 'pond' } = {}) {
    this.game = game;
    this.world = world;
    this.opaque = false;
    this.tx = tx;
    this.ty = ty;
    this.water = water;
    this.t = 0; // scene time
    this.phase = 'cast';
    this.phaseT = 0;
    this.rng = this.makeRng();
    this.bait = !!this.call('useBait');
    this.fish = this.call('hookFish', water, this.rng) || null;
    if (this.fish && !fishData(this.fish)) this.fish = null;
    this.omen = this.call('legendNear', water) || null; // Phase 4: an Old One is near: { id, sign }
    const sk = this.world?.skills?.mods?.() || {};
    this.delay = this.fish ? biteDelay(this.rng, { bait: this.bait, luck: this.call('todayLuck')?.fx?.fishBite }) * (sk.biteMult || 1) : NOTHING_WAIT; // M5 fishing perk
    this.nextNibble = 0.6 + this.rng() * 0.8;
    this.nibbleT = 0;
    this.fight = null;
    this.result = null; // { kind: 'caught'|'snapped'|'escaped'|'missed'|'nothing'|'early'|'cut', ... }
    this.shake = 0;
  }

  makeRng() {
    try {
      const r = typeof this.world?.rng === 'function' ? this.world.rng() : null;
      if (typeof r === 'function') return r;
    } catch {
      /* fall through */
    }
    return Math.random;
  }

  /** Call an optional world method; undefined when missing or when it throws. */
  call(name, ...args) {
    const fn = this.world?.[name];
    if (typeof fn !== 'function') return undefined;
    try {
      return fn.apply(this.world, args);
    } catch {
      return undefined;
    }
  }

  setPhase(p) {
    this.phase = p;
    this.phaseT = 0;
    const cue = { bite: 'bite', fight: 'reel' }[p]; // M8
    if (cue) this.game?.sfx?.(cue);
  }

  // ---- input helpers -----------------------------------------------------------
  /** A fresh press of any "do it" control (hook, reel in, OK). */
  actPressed() {
    const input = this.game.input;
    return !!(input.pressed?.('use') || input.pressed?.('interact') || input.confirmPressed?.() || input.mouse?.clicked);
  }

  /** Held: reel. Keyboard (use / interact / Enter), mouse button, gamepad A or X. */
  reeling() {
    const input = this.game.input;
    if (typeof input.down === 'function' && (input.down('use') || input.down('interact') || input.down('confirm'))) return true;
    return !!input.mouse?.down;
  }

  close() {
    if (this.world?.player?.action?.tool === 'fishing_rod') this.world.player.action = null;
    this.game.pop(this);
  }

  // ---- update --------------------------------------------------------------------
  update(dt, { blocked } = {}) {
    this.t += dt;
    // hold the rod pose (the play screen underneath is paused): cast, then a steady hold
    const pl = this.world?.player;
    if (pl) pl.action = { tool: 'fishing_rod', t: Math.min(this.t, 0.499), dur: 0.5 };
    this.phaseT += dt;
    if (this.shake > 0) this.shake = Math.max(0, this.shake - dt);
    if (blocked) return;
    const input = this.game.input;
    if (input.pressed?.('cancel') || input.pressed?.('pause')) {
      if (this.phase === 'fight') {
        this.finish({ kind: 'cut' });
        this.close();
        return;
      }
      if (this.phase === 'cast' || this.phase === 'wait') this.refundBait(); // M9: nothing bit yet, so the bait goes back in the bag
      this.close();
      return;
    }
    switch (this.phase) {
      case 'cast':
        if (this.phaseT >= CAST_TIME) this.setPhase('wait');
        break;
      case 'wait':
        this.updateWait(dt);
        break;
      case 'bite':
        if (this.actPressed()) {
          this.startFight();
          return;
        }
        if (this.phaseT >= HOOK_WINDOW) this.finish({ kind: 'missed' });
        break;
      case 'fight': {
        const state = this.fight.update(dt, this.reeling());
        if (this.fight.tension > 0.88) this.shake = 0.08;
        if (state !== 'fighting') this.endFight(state);
        break;
      }
      case 'result':
        if (this.phaseT > 0.25 && this.actPressed()) this.close();
        break;
      default:
        break;
    }
  }

  updateWait(dt) {
    if (this.phaseT > 0.2 && this.actPressed()) {
      this.finish({ kind: 'early' });
      return;
    }
    if (this.nibbleT > 0) this.nibbleT = Math.max(0, this.nibbleT - dt);
    if (this.fish) {
      this.nextNibble -= dt;
      if (this.nextNibble <= 0 && this.phaseT < this.delay - 0.4) {
        this.nibbleT = 0.22;
        this.nextNibble = 0.8 + this.rng() * 1.1;
      }
    }
    if (this.phaseT >= this.delay) {
      if (this.fish) this.setPhase('bite');
      else this.finish({ kind: 'nothing' });
    }
  }

  startFight() {
    const bonus = Number(this.call('fishingBandBonus')) || 0;
    this.fight = new ReelFight(this.fish, { bandBonus: Math.max(0, Math.min(0.2, bonus)), rng: this.rng });
    this.setPhase('fight');
  }

  endFight(state) {
    if (state === 'caught') {
      const size = Math.round(fishSize(this.fish, this.rng) * (this.world?.skills?.mods?.().fishSize || 1)); // M5 fishing perk
      const perfect = !!this.fight.perfect;
      const r = this.call('landFish', this.fish, size, perfect);
      const res = r && typeof r === 'object' ? r : {};
      this.finish({
        kind: 'caught',
        item: ITEMS[res.item] ? res.item : this.fish,
        size: Number.isFinite(res.size) ? res.size : size,
        quality: Number.isFinite(res.quality) ? res.quality : catchQuality(this.fish, size, perfect),
        record: !!res.record,
        perfect,
        legend: !!res.legend, // Phase 4
        waiting: !!res.waiting,
      });
      return;
    }
    this.game?.sfx?.('fish_escape'); // M8
    this.finish({ kind: state }); // 'snapped' | 'escaped'
  }

  /** M9: bait is only used up once a fish has bitten. */
  refundBait() {
    if (!this.bait || this.baitRefunded) return;
    this.baitRefunded = true;
    this.world?.inventory?.add?.('bait', 1);
  }

  finish(result) {
    if (result.kind === 'early' || result.kind === 'nothing') this.refundBait();
    this.result = result;
    this.setPhase('result');
  }

  // ---- world-space positions -------------------------------------------------------
  playScene() {
    const list = this.game.scenes || [];
    for (let i = list.length - 1; i >= 0; i--) {
      const s = list[i];
      if (s !== this && s?.cam && s.world) return s;
    }
    return null;
  }

  /** Screen positions of the rod tip and the bobber's resting point. */
  anchors() {
    const ps = this.playScene();
    const cam = ps?.cam || { x: 0, y: 0 };
    const p = this.world?.player;
    const dir = ROD_TIP[p?.dir] ? p.dir : 'down';
    const px = Number.isFinite(p?.x) ? p.x : this.tx * 16 + 8;
    const py = Number.isFinite(p?.y) ? p.y : this.ty * 16 + 24;
    const [ox, oy] = ROD_TIP[dir];
    const tip = { x: Math.round(px + ox - cam.x), y: Math.round(py + oy - cam.y) };
    const bob = { x: Math.round(this.tx * 16 + 8 - cam.x), y: Math.round(this.ty * 16 + 9 - cam.y) };
    return { tip, bob };
  }

  /** The bobber's current screen position and art state. */
  bobber() {
    const { tip, bob } = this.anchors();
    if (this.phase === 'cast') {
      const k = Math.min(1, this.phaseT / CAST_TIME);
      const arc = Math.sin(k * Math.PI) * 18;
      return { x: Math.round(tip.x + (bob.x - tip.x) * k), y: Math.round(tip.y + (bob.y - tip.y) * k - arc), state: 'float', air: k < 1 };
    }
    let x = bob.x;
    let y = bob.y + Math.round(Math.sin(this.t * 3) * 0.8);
    let state = 'float';
    if (this.phase === 'wait' && this.nibbleT > 0) {
      state = 'nibble';
      y += 1;
    }
    if (this.phase === 'bite') {
      state = 'bite';
      y += 2;
    }
    if (this.phase === 'fight' && this.fight) {
      state = 'reel';
      // the fish drags the bobber around; reeling draws it toward the rod tip a little as progress fills
      const k = this.fight.progress * 0.35;
      x = Math.round(bob.x + (tip.x - bob.x) * k + this.fight.pull * 3 + (this.shake > 0 ? (this.rng() < 0.5 ? -1 : 1) : 0));
      y = Math.round(bob.y + (tip.y + 10 - bob.y) * k + Math.sin(this.t * 9) * this.fight.pull);
    }
    if (this.phase === 'result') state = this.result?.kind === 'caught' ? 'reel' : 'float';
    return { x, y, state, air: false };
  }

  // ---- render --------------------------------------------------------------------------
  render(ctx) {
    const g = this.game;
    const showLine = this.phase !== 'result' || this.phaseT < 0.15;
    if (showLine) this.drawRig(ctx);
    if (this.phase === 'wait') this.drawWaitHint(ctx);
    if (this.phase === 'bite') this.drawBite(ctx);
    if (this.phase === 'fight') this.drawGauge(ctx);
    if (this.phase === 'result') this.drawResult(ctx);
    if (g.top !== this) return;
    const mouse = g.input?.lastDevice === 'mouse';
    if (this.phase === 'cast' || this.phase === 'wait') drawHintBar(ctx, g, [['use', 'Reel in'], ['cancel', 'Stop']]);
    else if (this.phase === 'bite') drawHintBar(ctx, g, [['interact', 'Hook it!']], { mouse: mouse ? '[Click] Hook it!' : null });
    else if (this.phase === 'fight') drawHintBar(ctx, g, [['interact', 'Hold to reel'], ['cancel', 'Cut line']], { mouse: mouse ? '[Hold click] Reel' : null });
    else drawHintBar(ctx, g, [['interact', 'OK']]);
  }

  drawRig(ctx) {
    const { tip } = this.anchors();
    const b = this.bobber();
    if (this.omen && (this.phase === 'wait' || this.phase === 'bite')) drawLegendShadow(ctx, b.x, b.y, this.t, this.fish === this.omen.id && (this.phase === 'bite' || this.nibbleT > 0)); // Phase 4
    const tension = this.phase === 'fight' && this.fight ? this.fight.tension : this.phase === 'bite' ? 0.5 : 0.15;
    if (typeof fishingArt.drawLine === 'function') fishingArt.drawLine(ctx, tip.x, tip.y, b.x, b.y - 2, tension);
    else fallbackLine(ctx, tip.x, tip.y, b.x, b.y - 2, tension);
    // splash when it lands, ripples while it floats
    if (this.phase === 'wait' && this.phaseT < SPLASH_TIME) {
      if (typeof fishingArt.drawSplash === 'function') fishingArt.drawSplash(ctx, b.x, b.y, this.phaseT / SPLASH_TIME);
    }
    if (typeof fishingArt.drawBobber === 'function') fishingArt.drawBobber(ctx, b.x, b.y, b.state, this.t);
    else fallbackBobber(ctx, b.x, b.y, b.state);
  }

  drawWaitHint(ctx) {
    if (this.phaseT < 0.6) return;
    const b = this.bobber();
    if (this.omen) return this.drawOmen(ctx, b); // Phase 4
    const dots = '.'.repeat(1 + (Math.floor(this.t * 2.5) % 3));
    const text = `Waiting${dots}`;
    const w = measure('Waiting...') + 8;
    const x = Math.round(Math.max(2, Math.min(this.game.width - w - 2, b.x - w / 2)));
    const y = Math.max(2, b.y - 26);
    drawPanel(ctx, x, y, w, 12, 'dark');
    drawText(ctx, text, x + 4, y + 3, { color: P.parchment });
  }

  /** Phase 4: the sign that an Old One is near, in place of "Waiting...". */
  drawOmen(ctx, b) {
    const lines = wrap(this.omen.sign, Math.min(170, this.game.width - 20));
    const w = Math.max(...lines.map((l) => measure(l))) + 10;
    const h = lines.length * LINE_HEIGHT + 5;
    const x = Math.round(Math.max(2, Math.min(this.game.width - w - 2, b.x - w / 2)));
    const y = Math.max(2, b.y - 18 - h);
    drawPanel(ctx, x, y, w, h, 'dark');
    lines.forEach((l, i) => drawText(ctx, l, x + 5, y + 3 + i * LINE_HEIGHT, { color: P.parchment }));
  }

  drawBite(ctx) {
    const b = this.bobber();
    const pulse = Math.floor(this.t * 12) % 2;
    const x = b.x - 5;
    const y = Math.max(2, b.y - 26 - pulse);
    drawPanel(ctx, x, y, 11, 15, 'select');
    // a chunky "!"
    ctx.fillStyle = BAD;
    ctx.fillRect(x + 4, y + 3, 3, 6);
    ctx.fillRect(x + 4, y + 10, 3, 2);
    // how long you have left
    const left = Math.max(0, 1 - this.phaseT / HOOK_WINDOW);
    ctx.fillStyle = P.outline;
    ctx.fillRect(x - 2, y + 17, 15, 3);
    ctx.fillStyle = left > 0.35 ? GOOD : BAD;
    ctx.fillRect(x - 1, y + 18, Math.max(0, Math.round(13 * left)), 1);
  }

  /** The tension gauge (with the safe band) and the catch meter, docked at the screen's right edge. */
  drawGauge(ctx) {
    const g = this.game;
    const f = this.fight;
    if (!f) return;
    const H = Math.max(96, Math.min(150, g.height - 70));
    const W = 58;
    const x = g.width - W - 6;
    const y = Math.max(4, Math.round((g.height - 16 - H) / 2) - 4);
    drawPanel(ctx, x, y, W, H, 'wood');
    // fish name / icon
    const fishId = this.fish;
    if (ITEMS[fishId]) drawItemIcon(ctx, fishId, x + 6, y + 5);
    drawText(ctx, 'Reel!', x + (ITEMS[fishId] ? 25 : 7), y + 9, { color: P.frame });

    const top = y + 24;
    const barH = H - 24 - 18;
    // tension bar (left)
    const tx = x + 8;
    const tw = 14;
    drawPanel(ctx, tx - 2, top - 2, tw + 4, barH + 4, 'slot');
    const yOf = (v) => Math.round(top + barH - v * barH);
    // zones: slack (bottom), safe band, snap (top)
    ctx.fillStyle = '#4b5f72';
    ctx.fillRect(tx, top, tw, barH);
    ctx.fillStyle = '#7a3a34';
    ctx.fillRect(tx, top, tw, Math.max(1, yOf(0.88) - top));
    const band = f.band;
    const by0 = yOf(band.hi);
    const by1 = yOf(band.lo);
    const inBand = f.inBand;
    ctx.fillStyle = inBand ? '#5fb04e' : '#3f8a3a';
    ctx.fillRect(tx, by0, tw, Math.max(2, by1 - by0));
    ctx.fillStyle = '#a6e08f';
    ctx.fillRect(tx, by0, tw, 1);
    ctx.fillRect(tx, by1 - 1, tw, 1);
    // the needle
    const ny = yOf(f.tension);
    const danger = f.tension > 0.88 || f.tension < 0.04;
    const flash = danger && Math.floor(this.t * 10) % 2 === 0;
    ctx.fillStyle = P.outline;
    ctx.fillRect(tx - 3, ny - 2, tw + 6, 4);
    ctx.fillStyle = flash ? BAD : P.white;
    ctx.fillRect(tx - 2, ny - 1, tw + 4, 2);
    // reel pull arrow: up while reeling
    if (this.reeling()) {
      ctx.fillStyle = AMBER;
      ctx.fillRect(tx + tw + 3, ny - 3, 1, 1);
      ctx.fillRect(tx + tw + 2, ny - 2, 3, 1);
    }
    // catch meter (right)
    const mx = x + W - 8 - 10;
    const mw = 10;
    drawPanel(ctx, mx - 2, top - 2, mw + 4, barH + 4, 'slot');
    ctx.fillStyle = WATER;
    ctx.fillRect(mx, top, mw, barH);
    const fill = Math.round(barH * Math.max(0, Math.min(1, f.progress)));
    ctx.fillStyle = f.progress > 0.8 ? P.gold : '#7cc4e8';
    ctx.fillRect(mx, top + barH - fill, mw, fill);
    // labels
    const ly = top + barH + 5;
    let msg = 'Hold to reel';
    let color = P.text;
    if (f.tension > 0.88) {
      msg = 'Too tight!';
      color = BAD;
    } else if (f.tension < 0.04) {
      msg = 'Slack!';
      color = BAD;
    } else if (inBand) {
      msg = 'Good';
      color = GOOD;
    }
    drawText(ctx, msg, x + Math.round(W / 2), ly, { color, align: 'center' });
  }

  drawResult(ctx) {
    const g = this.game;
    const r = this.result || { kind: 'nothing' };
    const lines = [];
    let title = '';
    let titleColor = P.text;
    if (r.kind === 'caught') {
      title = fishData(this.fish)?.name || ITEMS[r.item]?.name || 'A fish';
      titleColor = P.text;
      lines.push(`${r.size} cm`);
      if (r.legend) { // Phase 4
        lines.push('One of the Old Ones! There will never be another.');
        lines.push(r.waiting ? 'Your bag is full. Your catch will wait until there is room.' : 'Its mount is in your bag too.');
      }
      if (r.record) lines.push('New record!');
      else if (r.perfect) lines.push('A perfect catch.');
    } else {
      title = {
        snapped: 'The line snapped!',
        escaped: 'It shook the hook.',
        missed: 'It got away.',
        nothing: "Nothing's biting here right now.",
        early: 'Reeled in. Nothing on the hook.',
        cut: 'You cut the line.',
      }[r.kind] || 'It got away.';
      titleColor = r.kind === 'nothing' || r.kind === 'early' ? P.text : BAD;
      if (r.kind === 'snapped') lines.push('Ease off when the needle climbs.');
      if (r.kind === 'escaped') lines.push('Keep some tension on the line.');
      if (r.kind === 'missed') lines.push('Press as soon as you see the "!"');
      if (r.kind === 'nothing') lines.push('Try another time, season or water.');
    }
    const icon = r.kind === 'caught';
    const maxW = Math.min(g.width - 20, 220);
    const textW = maxW - (icon ? 40 : 16);
    const wrapped = [...wrap(title, textW).map((t) => ({ t, c: titleColor })), ...lines.flatMap((l) => wrap(l, textW).map((t) => ({ t, c: l === 'New record!' ? P.goldDark : P.textSoft })))];
    const w = Math.min(maxW, Math.max(...wrapped.map((l) => measure(l.t))) + (icon ? 44 : 20));
    const h = Math.max(icon ? 40 : 24, 12 + wrapped.length * LINE_HEIGHT);
    const x = Math.round((g.width - w) / 2);
    const y = Math.max(4, Math.round(g.height * 0.22) - Math.round(h / 2));
    drawPanel(ctx, x, y, w, h, 'paper');
    let tx = x + 8;
    if (icon) {
      drawPanel(ctx, x + 6, y + 6, 28, 28, 'slot');
      drawItemIcon(ctx, r.item, x + 12, y + 12, { quality: r.quality || 0 });
      tx = x + 40;
    }
    wrapped.forEach((l, i) => drawText(ctx, l.t, tx, y + 7 + i * LINE_HEIGHT, { color: l.c }));
  }
}

/** Plain fallbacks for when gfx/fishing.js is not there yet. */
function fallbackLine(ctx, x0, y0, x1, y1, tension) {
  const n = Math.max(2, Math.round(Math.hypot(x1 - x0, y1 - y0) / 2));
  const sag = (1 - Math.max(0, Math.min(1, tension))) * 8;
  ctx.fillStyle = 'rgba(240,240,240,0.8)';
  for (let i = 0; i <= n; i++) {
    const k = i / n;
    ctx.fillRect(Math.round(x0 + (x1 - x0) * k), Math.round(y0 + (y1 - y0) * k + Math.sin(k * Math.PI) * sag), 1, 1);
  }
}

function fallbackBobber(ctx, x, y, state) {
  ctx.fillStyle = P.outline;
  ctx.fillRect(x - 2, y - 3, 5, 5);
  ctx.fillStyle = state === 'bite' ? BAD : '#e04a3a';
  ctx.fillRect(x - 1, y - 2, 3, 2);
  ctx.fillStyle = P.white;
  ctx.fillRect(x - 1, y, 3, 1);
}
