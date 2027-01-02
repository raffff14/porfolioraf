// One farm animal (M4): a large portrait, name, kind, age, hearts (0..5), fed / petted today and what it produces.
// Rename picks from a short list of names (no text entry). The main thread pets the animal before pushing this
// screen. Reads world.animalInfo(id) and the animal object from world.animalsIn(mapId); acts through
// world.animalCommand(id, 'rename', name). Every member is optional.
import { drawPanel } from '../ui/frame.js';
import { drawText, measure, wrap, LINE_HEIGHT } from '../gfx/font.js';
import { P } from '../gfx/palette.js';
import { pointInRect } from '../core/util.js';
import { drawHintBar, GOOD } from '../ui/Tooltip.js';
import { drawItemIcon } from '../gfx/icons.js';
import { ITEMS } from '../data/items.js';
import { ANIMALS } from '../data/animals.js';
import * as animalArt from '../gfx/animals.js';
import { openAnimalMore } from '../world/pastureMenus.js'; // Phase 3: start a family, find a new home

/** Names to pick from (none of them a villager's). */
export const ANIMAL_NAMES = ['Clover', 'Biscuit', 'Pepper', 'Daisy', 'Juniper', 'Nutmeg', 'Willow', 'Bramble', 'Toffee', 'Acorn', 'Button', 'Marigold'];
const EMPTY = '#c4a57a';

function truncate(text, maxW) {
  text = String(text ?? '');
  if (measure(text) <= maxW) return text;
  let t = text;
  while (t.length > 1 && measure(`${t}...`) > maxW) t = t.slice(0, -1);
  return `${t.trimEnd()}...`;
}

function drawHeart(ctx, x, y, full) {
  const rows = ['.##.##.', '#######', '#######', '.#####.', '..###..', '...#...'];
  ctx.fillStyle = full ? '#d8504a' : EMPTY;
  rows.forEach((r, j) => {
    for (let i = 0; i < 7; i++) if (r[i] === '#') ctx.fillRect(x + i, y + j, 1, 1);
  });
}

function drawTick(ctx, x, y, on) {
  const rows = ['......#', '.....##', '#...##.', '##.##..', '.###...', '..#....'];
  ctx.fillStyle = on ? GOOD : EMPTY;
  rows.forEach((r, j) => {
    for (let i = 0; i < 7; i++) if (r[i] === '#') ctx.fillRect(x + i, y + j, 1, 1);
  });
}

export class AnimalScene {
  constructor(game, world, animalId) {
    this.game = game;
    this.world = world;
    this.id = animalId;
    this.opaque = false;
    this.t = 0;
    this.mode = 'main'; // 'main' | 'rename'
    this.focus = 0; // main: 0 Rename, 1 More, 2 Close; rename: name index
    this.rects = {};
  }

  call(name, ...args) {
    const fn = this.world?.[name];
    if (typeof fn !== 'function') return undefined;
    try {
      return fn.apply(this.world, args);
    } catch {
      return undefined;
    }
  }

  /** The live animal object (for the portrait), from the current map or any building. */
  animal() {
    for (const mapId of [this.world?.map?.id, 'coop', 'barn']) {
      if (!mapId) continue;
      const list = this.call('animalsIn', mapId);
      const a = Array.isArray(list) ? list.find((x) => x && x.id === this.id) : null;
      if (a) return a;
    }
    return null;
  }

  info() {
    const raw = this.call('animalInfo', this.id);
    const a = this.animal();
    const i = raw && typeof raw === 'object' ? raw : {};
    const type = a?.type && ANIMALS[a.type] ? a.type : Object.keys(ANIMALS).find((k) => ANIMALS[k].name === i.typeName) || null;
    return {
      name: i.name || a?.name || 'Animal',
      type,
      typeName: i.typeName || (type ? ANIMALS[type].name : ''),
      ageDays: Number.isFinite(i.ageDays) ? i.ageDays : null,
      baby: i.baby ?? a?.baby ?? false,
      hearts: Math.max(0, Math.min(5, Number.isFinite(i.hearts) ? Math.round(i.hearts) : a && Number.isFinite(a.friendship) ? Math.floor(a.friendship / 200) : 0)),
      fedToday: !!(i.fedToday ?? a?.fedToday),
      pettedToday: !!(i.pettedToday ?? a?.pettedToday),
      produce: i.produce && typeof i.produce === 'object' ? i.produce : null,
      status: i.status || null, // Phase 3: grazing, or a little one on the way
      found: !!raw || !!a,
    };
  }

  toast(msg) {
    if (msg) this.game.toast?.(msg);
  }

  rename(name) {
    const res = this.call('animalCommand', this.id, 'rename', name);
    if (res === undefined) this.toast(typeof this.world?.animalCommand === 'function' ? 'No response.' : 'You can\'t rename it right now.');
    else this.toast(res?.msg || (res?.ok ? `Now called ${name}.` : 'That did not work.'));
    this.mode = 'main';
    this.focus = 0;
  }

  // ---- input -------------------------------------------------------------------------
  update(dt, { blocked } = {}) {
    this.t += dt;
    if (blocked) return;
    const input = this.game.input;
    const m = input.mouse || {};
    const hit = (r) => r && pointInRect(m.x, m.y, r);
    if (input.pressed('cancel') || input.pressed('pause')) {
      if (this.mode === 'rename') {
        this.mode = 'main';
        this.focus = 0;
      } else this.game.pop(this);
      return;
    }
    if (m.clicked && hit(this.rects.close)) {
      this.game.pop(this);
      return;
    }
    if (this.mode === 'rename') {
      const n = ANIMAL_NAMES.length;
      const cols = 3;
      if (input.nav('left')) this.focus = (this.focus + n - 1) % n;
      if (input.nav('right')) this.focus = (this.focus + 1) % n;
      if (input.nav('up')) this.focus = (this.focus + n - cols) % n;
      if (input.nav('down')) this.focus = (this.focus + cols) % n;
      for (const r of this.rects.names || []) {
        if (!hit(r)) continue;
        if (m.moved) this.focus = r.i;
        if (m.clicked) {
          this.rename(ANIMAL_NAMES[r.i]);
          return;
        }
      }
      if (input.confirmPressed()) this.rename(ANIMAL_NAMES[this.focus]);
      return;
    }
    if (input.nav('left') || input.nav('up')) this.focus = Math.max(0, this.focus - 1);
    if (input.nav('right') || input.nav('down')) this.focus = Math.min(2, this.focus + 1);
    for (const [i, r] of (this.rects.buttons || []).entries()) {
      if (!hit(r)) continue;
      if (m.moved) this.focus = i;
      if (m.clicked) {
        this.activate(i);
        return;
      }
    }
    if (input.confirmPressed()) this.activate(this.focus);
  }

  activate(i) {
    if (i === 0) {
      this.mode = 'rename';
      const cur = ANIMAL_NAMES.indexOf(this.info().name);
      this.focus = cur >= 0 ? cur : 0;
    } else if (i === 1 && this.world?.herd?.get(this.id)) openAnimalMore(this.game, this.world, this.id, () => this.game.pop(this));
    else this.game.pop(this);
  }

  // ---- render ---------------------------------------------------------------------------
  render(ctx) {
    const g = this.game;
    ctx.fillStyle = 'rgba(18,12,24,0.45)';
    ctx.fillRect(0, 0, g.width, g.height);
    const PW = Math.min(g.width - 8, 260);
    const PH = Math.min(g.height - 22, 150);
    const x = Math.round((g.width - PW) / 2);
    const y = Math.max(2, Math.round((g.height - 16 - PH) / 2));
    drawPanel(ctx, x, y, PW, PH, 'wood');
    this.rects = {};
    const info = this.info();

    const close = { x: x + PW - 20, y: y + 6, w: 13, h: 13 };
    this.rects.close = close;
    drawPanel(ctx, close.x, close.y, close.w, close.h, 'paper');
    drawText(ctx, 'x', close.x + 4, close.y + 3, { color: P.frame });
    drawText(ctx, truncate(info.name, close.x - x - 18), x + 9, y + 9, { color: P.frame });

    // portrait
    const pw = 72;
    const ph = PH - 34;
    const px = x + 9;
    const py = y + 24;
    drawPanel(ctx, px, py, pw, ph, 'slot');
    ctx.fillStyle = '#c9b183';
    ctx.fillRect(px + 2, py + ph - 14, pw - 4, 12);
    const a = this.animal() || (info.type ? { id: this.id, type: info.type, baby: info.baby, dir: 'down', moving: false, mood: null, ready: info.produce?.ready } : null);
    if (a && typeof animalArt.drawAnimal === 'function') {
      const big = info.type === 'chicken' || info.type === 'duck' || info.baby ? 3 : 2;
      const portrait = { ...a, baby: info.baby, dir: 'down', moving: false, mood: info.pettedToday ? 'happy' : a.mood };
      ctx.save?.();
      ctx.translate?.(px + Math.round(pw / 2), py + ph - 6);
      ctx.scale?.(big, big);
      animalArt.drawAnimal(ctx, portrait, 0, 0, this.t);
      ctx.restore?.();
    } else {
      drawText(ctx, '?', px + Math.round(pw / 2), py + Math.round(ph / 2) - 3, { color: P.textSoft, align: 'center' });
    }

    // facts
    const fx = px + pw + 8;
    const fw = x + PW - 9 - fx;
    let fy = py;
    if (this.mode === 'rename') {
      this.drawNames(ctx, fx, fy, fw, PH - 34);
    } else {
      const kind = [info.baby ? 'Baby' : '', info.typeName].filter(Boolean).join(' ').trim() || 'Animal';
      const age = info.ageDays == null ? '' : `${info.ageDays} day${info.ageDays === 1 ? '' : 's'} old`;
      drawText(ctx, truncate(kind, fw), fx, fy, { color: P.text });
      if (age) drawText(ctx, age, fx + fw, fy, { color: P.textSoft, align: 'right' });
      fy += LINE_HEIGHT + 3;
      for (let i = 0; i < 5; i++) drawHeart(ctx, fx + i * 9, fy, i < info.hearts);
      fy += 10;
      drawTick(ctx, fx, fy, info.fedToday);
      drawText(ctx, info.fedToday ? 'Fed today' : 'Not fed yet', fx + 10, fy, { color: info.fedToday ? GOOD : P.textSoft });
      fy += LINE_HEIGHT;
      drawTick(ctx, fx, fy, info.pettedToday);
      drawText(ctx, info.pettedToday ? 'Petted today' : 'Not petted yet', fx + 10, fy, { color: info.pettedToday ? GOOD : P.textSoft });
      fy += LINE_HEIGHT + 3;
      const pr = info.produce;
      if (pr) {
        const pid = info.type ? ANIMALS[info.type].produce : null;
        let tx = fx;
        if (pid && ITEMS[pid]) {
          drawItemIcon(ctx, pid, fx, fy - 4);
          tx = fx + 18;
        }
        drawText(ctx, truncate(`${pr.name || ITEMS[pid]?.name || ''}${pr.ready ? ' - ready' : ''}`, fx + fw - tx), tx, fy, { color: pr.ready ? GOOD : P.text });
        fy += LINE_HEIGHT + 2;
        if (pr.note) {
          for (const l of wrap(String(pr.note), fw).slice(0, 2)) {
            drawText(ctx, l, fx, fy, { color: P.textSoft });
            fy += LINE_HEIGHT;
          }
        }
      } else if (!info.found) {
        drawText(ctx, truncate('It has wandered off.', fw), fx, fy, { color: P.textSoft });
      }
      if (info.status) drawText(ctx, truncate(info.status, fw), fx, fy, { color: GOOD });
      // buttons
      const by = y + PH - 21;
      const labels = ['Rename', 'More', 'Close'];
      let bx = x + PW - 9;
      const rects = [];
      for (let i = labels.length - 1; i >= 0; i--) {
        const bw = measure(labels[i]) + 16;
        bx -= bw;
        rects[i] = { x: bx, y: by, w: bw, h: 14 };
        bx -= 4;
      }
      this.rects.buttons = rects;
      rects.forEach((r, i) => {
        drawPanel(ctx, r.x, r.y, r.w, r.h, i === this.focus ? 'select' : 'paper');
        drawText(ctx, labels[i], r.x + Math.round(r.w / 2), r.y + 3, { color: P.text, align: 'center' });
      });
    }

    if (g.top === this) {
      if (this.mode === 'rename') drawHintBar(ctx, g, [['left', 'Choose'], ['interact', 'Name it'], ['cancel', 'Back']], { mouse: null });
      else drawHintBar(ctx, g, [['interact', 'Select'], ['cancel', 'Close']], { mouse: null });
    }
  }

  drawNames(ctx, x, y, w, h) {
    drawText(ctx, 'Choose a name', x, y, { color: P.frame });
    const cols = 3;
    const cw = Math.floor((w - (cols - 1) * 2) / cols);
    const rh = Math.max(12, Math.min(16, Math.floor((h - LINE_HEIGHT - 4) / Math.ceil(ANIMAL_NAMES.length / cols)) - 1));
    this.rects.names = [];
    ANIMAL_NAMES.forEach((n, i) => {
      const r = { x: x + (i % cols) * (cw + 2), y: y + LINE_HEIGHT + 3 + Math.floor(i / cols) * (rh + 1), w: cw, h: rh, i };
      this.rects.names.push(r);
      drawPanel(ctx, r.x, r.y, r.w, r.h, i === this.focus ? 'select' : 'paper');
      drawText(ctx, truncate(n, cw - 4), r.x + Math.round(cw / 2), r.y + Math.round((rh - 7) / 2), { color: P.text, align: 'center' });
    });
  }
}
