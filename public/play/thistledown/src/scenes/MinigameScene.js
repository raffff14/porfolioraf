// M6 festival minigame screen: intro card → play → result card. Logic lives in systems/Minigames.js.
// new MinigameScene(game, { kind: 'petals'|'toss'|'snowball', rng, onDone(score), title? })
// Intro: Interact starts, Esc cancels (onDone(null)). Play: arrows + Interact/Use; Esc stops early (the score so far
// counts). Result: Interact/Esc/click closes and calls onDone(score). The scene is opaque while playing.
import { drawPanel } from '../ui/frame.js';
import { drawText, drawOutlinedText, wrap, measure, LINE_HEIGHT } from '../gfx/font.js';
import { P } from '../gfx/palette.js';
import { drawHintBar } from '../ui/Tooltip.js';
import { Minigame, MINIGAMES, FIELD } from '../systems/Minigames.js';
import { drawKite } from '../gfx/festSprites.js'; // Phase 4
import { KITE_PAPERS } from '../data/festivalYears.js';

const PAD = 8;

export class MinigameScene {
  constructor(game, { kind = 'petals', rng = Math.random, onDone = null, title = null, opts = null } = {}) {
    this.game = game;
    this.kind = MINIGAMES[kind] ? kind : 'petals';
    this.rng = rng;
    this.onDone = onDone;
    this.title = title || MINIGAMES[this.kind].name;
    this.opaque = false;
    this.state = 'intro'; // 'intro' | 'play' | 'result'
    this.game0 = new Minigame(this.kind, rng, opts); // opts: your kite (Phase 4)
    this.t = 0;
    this.closed = false;
    this.best = null;
  }

  get mini() {
    return this.game0;
  }

  close(score) {
    if (this.closed) return;
    this.closed = true;
    this.game.pop(this);
    this.onDone?.(score);
  }

  update(dt, { blocked } = {}) {
    this.t += dt;
    if (blocked || this.closed) return;
    const input = this.game.input;
    const m = input.mouse || {};
    const act = input.pressed('interact') || input.pressed('use') || input.pressed('confirm');
    if (this.state === 'intro') {
      if (input.pressed('cancel') || input.pressed('pause')) return this.close(null);
      if (act || m.clicked) {
        this.state = 'play';
        this.opaque = true;
      }
      return;
    }
    if (this.state === 'play') {
      if (input.pressed('cancel') || input.pressed('pause')) {
        this.game0.finish();
      } else {
        const held = input.down('interact') || input.down('use') || input.down('confirm') || !!m.down;
        const before = this.game0.score; // M8: a plink for points, a thud for a miss
        this.game0.update(dt, {
          left: input.down('left'),
          right: input.down('right'),
          up: input.down('up'),
          down: input.down('down'),
          action: held,
          actionPressed: act || !!m.clicked,
        });
        if (this.game0.score > before) this.game?.sfx?.('minigame_point');
        else if (this.game0.score < before) this.game?.sfx?.('minigame_miss');
      }
      if (this.game0.done) {
        this.state = 'result';
        this.resultT = 0;
      }
      return;
    }
    // result
    this.resultT += dt;
    if (this.resultT > 0.4 && (act || input.pressed('cancel') || input.pressed('pause') || m.clicked)) this.close(this.game0.score);
  }

  render(ctx) {
    const g = this.game;
    ctx.fillStyle = this.state === 'play' ? 'rgba(18,12,24,0.92)' : 'rgba(18,12,24,0.6)';
    ctx.fillRect(0, 0, g.width, g.height);
    const pw = FIELD.w + PAD * 2;
    const ph = FIELD.h + PAD * 2 + 22;
    const x = Math.round((g.width - pw) / 2);
    const y = Math.max(2, Math.round((g.height - ph) / 2) - 8);
    drawPanel(ctx, x, y, pw, ph, 'wood');
    drawText(ctx, this.title, x + PAD + 2, y + 8, { color: P.frame });
    const mg = this.game0;
    const fx = x + PAD;
    const fy = y + 20;
    // status line: time + score
    const tl = mg.timeLeft;
    const status = tl != null ? `${Math.ceil(tl)}s` : mg.kind === 'toss' ? `Rings ${mg.ringsLeft}` : '';
    drawText(ctx, `Score ${mg.score}`, x + pw - PAD - 2, y + 8, { color: P.goldDark, align: 'right' });
    if (status) drawText(ctx, status, x + pw - PAD - 2 - measure(`Score ${mg.score}`) - 10, y + 8, { color: tl != null && tl < 6 ? '#b23a2e' : P.textSoft, align: 'right' });

    ctx.save();
    ctx.beginPath?.();
    ctx.rect?.(fx, fy, FIELD.w, FIELD.h);
    ctx.clip?.();
    DRAW[mg.kind](ctx, mg, fx, fy, this.t);
    for (const p of mg.pops) {
      ctx.globalAlpha = Math.max(0, 1 - p.t / 0.8);
      const neg = p.text.startsWith('-') || p.text === 'miss';
      drawOutlinedText(ctx, p.text, Math.round(fx + p.x), Math.round(fy + p.y - p.t * 14), { color: neg ? '#f08a7a' : P.highlight, align: 'center' });
    }
    ctx.globalAlpha = 1;
    ctx.restore();
    // field frame
    ctx.fillStyle = P.frameDark;
    ctx.fillRect(fx - 1, fy - 1, FIELD.w + 2, 1);
    ctx.fillRect(fx - 1, fy + FIELD.h, FIELD.w + 2, 1);
    ctx.fillRect(fx - 1, fy, 1, FIELD.h);
    ctx.fillRect(fx + FIELD.w, fy, 1, FIELD.h);

    if (this.state === 'intro') this.renderCard(ctx, fx, fy, MINIGAMES[mg.kind].help, 'Press E to start');
    if (this.state === 'result') {
      const extra = resultLine(mg);
      this.renderCard(ctx, fx, fy, `${extra}`, `Final score: ${mg.score}`, true);
    }
    if (g.top === this) {
      if (this.state === 'intro') drawHintBar(ctx, g, [['interact', 'Start'], ['cancel', 'Back']]);
      else if (this.state === 'play') drawHintBar(ctx, g, playHints(mg.kind));
      else drawHintBar(ctx, g, [['interact', 'Done']]);
    }
  }

  renderCard(ctx, fx, fy, body, head, result = false) {
    const cw = FIELD.w - 20;
    const lines = wrap(String(body || ''), cw - 12);
    const ch = 22 + lines.length * LINE_HEIGHT + 6;
    const cx = fx + 10;
    const cy = fy + Math.round((FIELD.h - ch) / 2);
    drawPanel(ctx, cx, cy, cw, ch, 'paper');
    drawText(ctx, head, cx + cw / 2, cy + 6, { color: result ? P.goldDark : P.frame, align: 'center' });
    lines.forEach((l, i) => drawText(ctx, l, cx + cw / 2, cy + 19 + i * LINE_HEIGHT, { color: P.text, align: 'center' }));
  }
}

function resultLine(mg) {
  const r = mg.result();
  if (mg.kind === 'petals') return `Pink ${r.caught.pink}  Gold ${r.caught.gold}  Twigs ${r.caught.twig}`;
  if (mg.kind === 'toss') return `${mg.landed.filter((l) => l.points > 0).length} of 10 rings on a peg`;
  if (mg.kind === 'kite') return `Best height: ${r.best} metres`;
  if (mg.kind === 'moths') return `${r.counted.common} glow-moths and ${r.counted.rare} blue ones`;
  return `${r.hits} hits with 12 snowballs`;
}

function playHints(kind) {
  if (kind === 'petals') return [['left', 'Move'], ['cancel', 'Stop']];
  if (kind === 'toss') return [['interact', 'Lock aim / power'], ['cancel', 'Stop']];
  if (kind === 'kite') return [['left', 'Lean'], ['interact', 'Hold to climb'], ['cancel', 'Stop']];
  if (kind === 'moths') return [['up', 'Move'], ['cancel', 'Stop']];
  return [['up', 'Aim'], ['interact', 'Throw'], ['cancel', 'Stop']];
}

// ------------------------------------------------------------------------------------------- drawing
const rect = (ctx, c, x, y, w, h) => {
  ctx.fillStyle = c;
  ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
};

const DRAW = {
  petals(ctx, mg, fx, fy, t) {
    // spring sky, a blossom bough along the top, a meadow strip at the bottom
    const bands = ['#bfe3f2', '#cbe9f3', '#d8eff4', '#e4f3f2'];
    bands.forEach((c, i) => rect(ctx, c, fx, fy + (i * FIELD.h) / 4, FIELD.w, FIELD.h / 4 + 1));
    rect(ctx, '#7a5236', fx, fy + 4, FIELD.w, 3);
    for (let i = 0; i < 14; i++) {
      const bx = fx + ((i * 23) % FIELD.w);
      const by = fy + 2 + ((i * 7) % 6);
      rect(ctx, '#f4b6c8', bx, by, 9, 5);
      rect(ctx, '#ee8fa8', bx + 2, by + 1, 5, 3);
      rect(ctx, '#fbe0e8', bx + 1, by, 3, 1);
    }
    rect(ctx, P.grassLight, fx, fy + FIELD.h - 5, FIELD.w, 5);
    rect(ctx, P.grassDark, fx, fy + FIELD.h - 2, FIELD.w, 2);
    for (const it of mg.items) {
      const x = fx + it.x;
      const y = fy + it.y;
      if (it.kind === 'twig') {
        rect(ctx, '#6b4a2e', x - 4, y, 8, 2);
        rect(ctx, '#4a3020', x - 2, y - 1, 1, 1);
        rect(ctx, '#4a3020', x + 2, y + 2, 1, 1);
        rect(ctx, '#4a3020', x - 4, y + 2, 1, 1);
      } else if (it.kind === 'gold') {
        rect(ctx, '#e8c050', x - 2, y - 1, 4, 3);
        rect(ctx, '#ffe58a', x - 1, y - 1, 2, 1);
        if (Math.sin(t * 12 + it.phase) > 0.3) rect(ctx, P.white, x + 2, y - 3, 1, 1);
      } else {
        const tilt = it.rot > 0 ? 1 : 0;
        rect(ctx, '#ee8fa8', x - 2, y - 1 + tilt, 4, 2);
        rect(ctx, '#f8c6d4', x - 1, y - 1, 2, 1);
      }
    }
    // basket
    const b = mg.basket;
    const bx = fx + b.x - b.w / 2;
    const by = fy + b.y;
    const shake = b.stun ? Math.round(Math.sin(t * 50)) : 0;
    rect(ctx, '#553420', bx + shake, by, b.w, 8);
    rect(ctx, '#9c6b43', bx + 1 + shake, by + 1, b.w - 2, 6);
    for (let i = 2; i < b.w - 2; i += 3) rect(ctx, '#bd8858', bx + i + shake, by + 2, 1, 4);
    rect(ctx, '#764d2e', bx + 1 + shake, by + 4, b.w - 2, 1);
    if (b.stun) drawText(ctx, '!', bx + b.w / 2, by - 9, { color: '#b23a2e', align: 'center' });
  },

  toss(ctx, mg, fx, fy) {
    // a mown lawn seen from above with stripes, hay bales at the back
    for (let i = 0; i < 8; i++) rect(ctx, i % 2 ? '#79bd5c' : '#6cb452', fx, fy + i * 14, FIELD.w, 14);
    rect(ctx, '#e3c46e', fx + 8, fy + 4, 18, 8);
    rect(ctx, '#c9a24c', fx + 8, fy + 10, 18, 2);
    rect(ctx, '#e3c46e', fx + FIELD.w - 26, fy + 4, 18, 8);
    rect(ctx, '#c9a24c', fx + FIELD.w - 26, fy + 10, 18, 2);
    // throw line
    rect(ctx, P.white, fx + 6, fy + mg.origin.y - 3, FIELD.w - 12, 1);
    const ringColour = ['#e05a3a', '#3a7ad0', '#e8c050'];
    for (const p of mg.pegs) {
      const px = fx + p.x;
      const py = fy + p.y;
      rect(ctx, 'rgba(0,0,0,0.2)', px - p.r, py - 1, p.r * 2, 3); // target disc shadow
      rect(ctx, p.points === 5 ? '#f3d35b' : p.points === 3 ? '#9fd0f0' : '#f4e6c6', px - p.r + 1, py - 2, p.r * 2 - 2, 3);
      rect(ctx, '#553420', px - 1, py - 9, 3, 9);
      rect(ctx, '#9c6b43', px, py - 9, 1, 8);
      drawText(ctx, String(p.points), px + p.r + 1, py - 6, { color: P.outline });
    }
    mg.landed.forEach((l, i) => {
      const c = ringColour[i % 3];
      rect(ctx, c, fx + l.x - 3, fy + l.y - (l.points ? 4 : 1), 7, 2);
    });
    // aim arrow along the throw line and the power meter
    const ax = fx + mg.aimX;
    const oy = fy + mg.origin.y;
    if (mg.phase === 'aim' || mg.phase === 'power') {
      rect(ctx, P.outline, ax - 1, oy - 10, 3, 6);
      rect(ctx, P.highlight, ax, oy - 9, 1, 4);
      rect(ctx, P.outline, ax - 2, oy - 11, 5, 1);
    }
    if (mg.phase === 'power') {
      const mh = 60;
      const mx = fx + FIELD.w - 10;
      const my = fy + FIELD.h - mh - 12;
      rect(ctx, P.outline, mx - 1, my - 1, 6, mh + 2);
      rect(ctx, '#3a2d46', mx, my, 4, mh);
      const h = Math.round(mh * mg.power);
      rect(ctx, mg.power > 0.85 ? '#e05a3a' : mg.power > 0.5 ? '#e8c050' : '#6cc26a', mx, my + mh - h, 4, h);
      // the trajectory hint: a faint dotted line toward the landing spot
      const ty = mg.origin.y - 8 - mg.power * 92;
      for (let k = 1; k < 6; k++) {
        const yy = mg.origin.y + (ty - mg.origin.y) * (k / 6);
        rect(ctx, 'rgba(255,255,255,0.6)', fx + mg.origin.x + (mg.aimX - mg.origin.x) * (k / 6), fy + yy, 1, 1);
      }
    }
    if (mg.ring) {
      const r = mg.ring;
      rect(ctx, 'rgba(0,0,0,0.25)', fx + r.x - 3, fy + r.y - 1, 6, 2);
      const c = ringColour[mg.landed.length % 3];
      const rx = fx + r.x - 3;
      const ry = fy + r.y - r.h - 3;
      rect(ctx, c, rx, ry, 7, 1);
      rect(ctx, c, rx, ry + 4, 7, 1);
      rect(ctx, c, rx, ry, 1, 5);
      rect(ctx, c, rx + 6, ry, 1, 5);
    }
  },

  snowball(ctx, mg, fx, fy, t) {
    rect(ctx, '#eef4fa', fx, fy, FIELD.w, FIELD.h);
    for (let i = 0; i < 30; i++) rect(ctx, '#dbe6f1', fx + ((i * 37) % FIELD.w), fy + ((i * 19) % FIELD.h), 2, 1);
    // lane rails (wooden fences the cut-outs slide along)
    for (const lane of mg.lanes) {
      rect(ctx, '#9c6b43', fx, fy + lane.y, FIELD.w, 2);
      rect(ctx, '#764d2e', fx, fy + lane.y + 2, FIELD.w, 1);
      drawText(ctx, `${lane.points}`, fx + 2, fy + lane.y + 4, { color: P.frame });
    }
    for (const tg of mg.targets) {
      const ly = fy + mg.lanes[tg.lane].y;
      const x = fx + tg.x;
      if (tg.down) {
        // knocked flat onto the rail
        rect(ctx, '#c9b8a0', x - 6, ly - 3, 12, 3);
        rect(ctx, P.white, x - 5, ly - 3, 10, 2);
        continue;
      }
      rect(ctx, '#7a5236', x - 1, ly - 4, 2, 4); // stand
      rect(ctx, P.outline, x - 4, ly - 12, 8, 8);
      rect(ctx, P.white, x - 3, ly - 11, 6, 6);
      rect(ctx, P.outline, x - 3, ly - 17, 6, 6);
      rect(ctx, P.white, x - 2, ly - 16, 4, 4);
      rect(ctx, P.outline, x - 1, ly - 15, 1, 1);
      rect(ctx, P.outline, x + 1, ly - 15, 1, 1);
      rect(ctx, P.fire, x, ly - 14, 2, 1);
      rect(ctx, '#c9534f', x - 3, ly - 12, 6, 1); // scarf
    }
    for (const s of mg.splats) {
      const a = Math.max(0, 1 - s.t / 0.6);
      ctx.globalAlpha = a;
      rect(ctx, P.white, fx + s.x - 3, fy + s.y - 1, 7, 3);
      rect(ctx, P.white, fx + s.x - 1, fy + s.y - 3, 3, 7);
      ctx.globalAlpha = 1;
    }
    for (const b of mg.balls) {
      const k = b.t / b.dur;
      const sz = Math.max(2, Math.round(5 - k * 3));
      rect(ctx, '#b8c8d8', fx + b.x - sz / 2, fy + b.y - sz / 2 + 1, sz, sz);
      rect(ctx, P.white, fx + b.x - sz / 2, fy + b.y - sz / 2, sz, sz);
    }
    // crosshair
    const cx = Math.round(fx + mg.cross.x);
    const cy = Math.round(fy + mg.cross.y);
    const pulse = Math.sin(t * 8) > 0 ? '#b23a2e' : '#d6534a';
    rect(ctx, pulse, cx - 5, cy, 3, 1);
    rect(ctx, pulse, cx + 3, cy, 3, 1);
    rect(ctx, pulse, cx, cy - 5, 1, 3);
    rect(ctx, pulse, cx, cy + 3, 1, 3);
    // snowballs left, bottom-left
    for (let i = 0; i < mg.throwsLeft; i++) rect(ctx, P.white, fx + 3 + i * 5, fy + FIELD.h - 6, 4, 4);
  },

  // ---- Phase 4 ----
  kite(ctx, mg, fx, fy, t) {
    ['#9ccbe8', '#aed6ec', '#c2e2f0', '#d8eef2'].forEach((c, i) => rect(ctx, c, fx, fy + i * 24, FIELD.w, 25));
    const g = mg.gust;
    const wind = g.phase === 'blow' ? g.dir * 26 * g.power : 4;
    for (let i = 0; i < 4; i++) { // clouds drift with the wind
      const cx = (((i * 47 + t * 4) % (FIELD.w + 40)) + FIELD.w + 40) % (FIELD.w + 40) - 30;
      const cy = 10 + ((i * 19) % 44);
      rect(ctx, '#f4fafc', fx + cx, fy + cy, 24, 4);
      rect(ctx, '#ffffff', fx + cx + 5, fy + cy - 3, 12, 4);
    }
    if (g.phase === 'blow') { // streaks show which way it pushes
      for (let i = 0; i < 7; i++) {
        const sx = (((i * 31 + t * wind * 5) % FIELD.w) + FIELD.w) % FIELD.w;
        rect(ctx, 'rgba(255,255,255,0.75)', fx + sx, fy + 12 + i * 11, 14, 1);
      }
    }
    // the height bands: 1, 2 and 3 points
    [[0.45, '2'], [0.8, '3']].forEach(([h, n]) => {
      const y = fy + 76 - h * 62;
      for (let x = 0; x < FIELD.w; x += 8) rect(ctx, 'rgba(60,90,120,0.28)', fx + x, y, 3, 1);
      drawText(ctx, n, fx + 3, y - 9, { color: '#4a6a86' });
    });
    // hill and grass: it bends with the gust, and just before it
    rect(ctx, '#7ab85a', fx, fy + 92, FIELD.w, 20);
    rect(ctx, '#5f9e46', fx, fy + 104, FIELD.w, 8);
    const bend = g.phase === 'calm' ? Math.round(Math.sin(t * 2)) : g.dir * (g.phase === 'warn' ? 3 : 4);
    for (let i = 0; i < 26; i++) {
      const x = fx + 3 + i * 6;
      const h = 4 + (i % 3);
      for (let j = 0; j < h; j++) rect(ctx, j > h - 3 ? '#a4d878' : '#4f8e3c', x + Math.round((bend * j) / h), fy + 94 - j + (i % 2) * 5, 1, 1);
    }
    if (g.phase === 'warn') drawOutlinedText(ctx, g.dir < 0 ? '< gust' : 'gust >', fx + (g.dir < 0 ? 30 : FIELD.w - 30), fy + 78, { color: '#ffe9a8', align: 'center' });
    // the string, you, and the kite
    const kx = mg.kite.x + (mg.kite.stun ? Math.sin(t * 40) * 2 : 0);
    const ky = mg.kiteY;
    const taut = mg.strain;
    for (let i = 0; i <= 40; i++) {
      const u = i / 40;
      const sag = Math.sin(u * Math.PI) * (10 * (1 - taut));
      rect(ctx, taut > 0.7 ? '#d8483c' : '#f8f4e8', fx + 80 + (kx - 80) * u, fy + 92 + (ky - 92) * u + sag, 1, 1);
    }
    rect(ctx, '#3a4a7a', fx + 77, fy + 93, 6, 7);
    rect(ctx, '#e8b890', fx + 78, fy + 88, 4, 5);
    rect(ctx, '#5a3a22', fx + 77, fy + 86, 6, 3);
    drawKite(ctx, fx + kx, fy + ky, mg.opts.shape, KITE_PAPERS[mg.opts.paper]?.color);
    // strain, bottom right
    rect(ctx, P.outline, fx + FIELD.w - 46, fy + FIELD.h - 8, 42, 5);
    rect(ctx, '#f0e6d0', fx + FIELD.w - 45, fy + FIELD.h - 7, 40, 3);
    rect(ctx, taut > 0.7 ? '#d8483c' : taut > 0.4 ? '#e8b03a' : '#6cb452', fx + FIELD.w - 45, fy + FIELD.h - 7, 40 * taut, 3);
    drawOutlinedText(ctx, 'String', fx + FIELD.w - 50, fy + FIELD.h - 11, { color: '#fbf6e4', align: 'right' });
  },

  moths(ctx, mg, fx, fy, t) {
    ['#141a34', '#182240', '#1c2c48', '#1e3844'].forEach((c, i) => rect(ctx, c, fx, fy + i * 24, FIELD.w, 25));
    for (let i = 0; i < 26; i++) if (Math.sin(t * 1.4 + i * 2.1) > -0.5) rect(ctx, i % 4 ? '#7a88b0' : '#d8e0f4', fx + ((i * 97) % FIELD.w), fy + ((i * 41) % 33), 1, 1);
    for (let i = 0; i < 9; i++) { // trees round the glade
      const x = fx + i * 20 - 6;
      const h = 14 + ((i * 7) % 12);
      rect(ctx, '#0f1c26', x, fy + 40 - h, 18, h + 8);
      rect(ctx, '#0f1c26', x + 4, fy + 36 - h, 10, 5);
    }
    rect(ctx, '#15302e', fx, fy + 46, FIELD.w, FIELD.h - 46);
    for (let i = 0; i < 60; i++) rect(ctx, i % 3 ? '#1c3e38' : '#265042', fx + ((i * 37) % FIELD.w), fy + 50 + ((i * 23) % 60), 1, 3);
    for (const m of mg.moths) {
      const x = Math.round(fx + m.x);
      const y = Math.round(fy + m.y);
      const wing = Math.sin(t * 14 + m.phase * 5) > 0 ? 2 : 1;
      const c = m.rare ? '#9ad4ff' : '#d8f4a0';
      if (m.lit > 0.05) {
        ctx.globalAlpha = 0.16 * m.lit;
        rect(ctx, c, x - 6, y - 4, 13, 9);
        rect(ctx, c, x - 4, y - 6, 9, 13);
        ctx.globalAlpha = 0.3 + 0.7 * m.lit;
      } else ctx.globalAlpha = 0.3;
      rect(ctx, c, x - wing, y - 1, wing, 2);
      rect(ctx, c, x + 1, y - 1, wing, 2);
      rect(ctx, '#fffbe0', x, y - 1, 1, 3);
      ctx.globalAlpha = 1;
      if (m.held > 0) rect(ctx, '#f6e8a8', x - 5, y + 7, Math.min(11, (m.held / 0.6) * 11), 1);
    }
    const r = mg.ring;
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2 + t * 0.4;
      rect(ctx, i % 2 ? '#f6e8a8' : '#a89a6a', fx + r.x + Math.cos(a) * r.r, fy + r.y + Math.sin(a) * r.r, 1, 1);
    }
  },
};
