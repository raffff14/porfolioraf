// Cooking at the farmhouse stove (M4): the recipe list (unknown ones as "???" until a villager's letter teaches them),
// the selected dish's ingredients with have/need (tags like "Any fish" by INGREDIENT_TAGS label), energy and buff,
// and a Cook button. Reads world.cookingList() and acts only through world.cook(id); both are optional, so the
// screen still lists the dishes from data (starting ones known, no counts) before the cooking system exists.
import { drawPanel } from '../ui/frame.js';
import { drawText, measure, wrap, LINE_HEIGHT } from '../gfx/font.js';
import { P } from '../gfx/palette.js';
import { pointInRect } from '../core/util.js';
import { drawHintBar, GOOD, BAD } from '../ui/Tooltip.js';
import { drawItemIcon } from '../gfx/icons.js';
import { ITEMS } from '../data/items.js';
import { DISHES, BUFFS, INGREDIENT_TAGS } from '../data/cooking.js';
import { panelIntro, panelOutro, closeScene } from '../ui/anim.js'; // P2-E

const ROW = 18;
const num = (v, d = 0) => (Number.isFinite(v) ? v : d);
/** A representative icon for each ingredient tag. */
const TAG_ICON = { any_fish: 'bluegill', any_mushroom: 'morel', any_berry: 'wild_raspberry', any_egg: 'egg', any_milk: 'milk' };

function truncate(text, maxW) {
  text = String(text ?? '');
  if (measure(text) <= maxW) return text;
  let t = text;
  while (t.length > 1 && measure(`${t}...`) > maxW) t = t.slice(0, -1);
  return `${t.trimEnd()}...`;
}

/** '3 h' / '45 min' for buff durations in game minutes. */
export function buffDuration(minutes) {
  const m = Math.max(0, Math.round(num(minutes)));
  if (m >= 60 && m % 60 === 0) return `${m / 60} h`;
  if (m >= 60) return `${Math.floor(m / 60)} h ${m % 60} min`;
  return `${m} min`;
}

const labelOf = (key) => INGREDIENT_TAGS[key]?.label || ITEMS[key]?.name || String(key ?? '');

export class CookingScene {
  constructor(game, world) {
    this.game = game;
    this.world = world;
    this.opaque = false;
    this.index = 0;
    this.scroll = 0;
    this.t = 0;
    this.rects = {};
    // open on the first dish you can cook, else the first known one
    const list = this.entries();
    const i = list.findIndex((e) => e.known && e.canCook);
    this.index = i >= 0 ? i : Math.max(0, list.findIndex((e) => e.known));
  }

  /** world.cookingList() normalised over DISHES (data order). */
  entries() {
    let list = null;
    try {
      list = typeof this.world?.cookingList === 'function' ? this.world.cookingList() : null;
    } catch {
      list = null;
    }
    const live = Array.isArray(list);
    const byId = new Map((live ? list : []).filter((e) => e && DISHES[e.id]).map((e) => [e.id, e]));
    return Object.entries(DISHES).map(([id, d]) => {
      const e = byId.get(id) || {};
      const ings = Array.isArray(e.ingredients) && e.ingredients.length
        ? e.ingredients.filter((x) => x && typeof x === 'object').map((x) => ({ key: x.key, label: x.label || labelOf(x.key), need: num(x.need, 1), have: Number.isFinite(x.have) ? x.have : null }))
        : d.ingredients.map(([key, need]) => ({ key, label: labelOf(key), need, have: null }));
      return {
        id,
        name: e.name || d.name,
        energy: num(e.energy, num(d.energy)),
        buff: e.buff && typeof e.buff === 'object' ? e.buff : d.buff || null,
        ingredients: ings,
        known: byId.has(id) ? !!e.known : d.learn === 'start',
        canCook: byId.has(id) ? !!e.canCook : false,
        live: byId.has(id),
      };
    });
  }

  toast(msg) {
    if (msg) this.game.toast?.(msg);
  }

  cook(e) {
    if (!e) return;
    if (!e.known) {
      this.toast('You have not learned that one yet.');
      return;
    }
    const w = this.world;
    if (typeof w?.cook !== 'function') {
      this.toast('The stove is cold.');
      return;
    }
    let res;
    try {
      res = w.cook(e.id);
      if (res?.ok) this.game.sfx?.('cook'); // M8
    } catch {
      res = null;
    }
    if (!res) {
      this.toast('No response.');
      return;
    }
    this.toast(res.msg || (res.ok ? `Cooked ${e.name}.` : `You can't cook ${e.name} right now.`));
  }

  // ---- input ---------------------------------------------------------------------
  update(dt, { blocked } = {}) {
    this.t += dt;
    if (blocked) return;
    const input = this.game.input;
    const m = input.mouse || {};
    const hit = (r) => r && pointInRect(m.x, m.y, r);
    if (input.pressed('cancel') || input.pressed('pause')) {
      closeScene(this.game, this);
      return;
    }
    if (m.clicked && hit(this.rects.close)) {
      closeScene(this.game, this);
      return;
    }
    const list = this.entries();
    const n = list.length;
    if (n) {
      if (input.nav('up')) this.index = (this.index + n - 1) % n;
      if (input.nav('down')) this.index = (this.index + 1) % n;
      if (m.wheel) this.index = Math.max(0, Math.min(n - 1, this.index + Math.sign(m.wheel)));
      for (const r of this.rects.rows || []) if (hit(r) && (m.moved || m.clicked)) this.index = r.i;
    }
    if (m.clicked && hit(this.rects.button)) {
      this.cook(list[this.index]);
      return;
    }
    if (input.confirmPressed()) this.cook(list[this.index]);
  }

  // ---- render ---------------------------------------------------------------------
  render(ctx) {
    const g = this.game;
    ctx.fillStyle = 'rgba(18,12,24,0.5)';
    ctx.fillRect(0, 0, g.width, g.height);
    panelIntro(ctx, this); // P2-E: gentle slide + fade in
    const PW = Math.min(g.width - 8, 380);
    const PH = Math.min(g.height - 22, 210);
    const x = Math.round((g.width - PW) / 2);
    const y = Math.max(2, Math.round((g.height - 16 - PH) / 2));
    drawPanel(ctx, x, y, PW, PH, 'wood');
    this.rects = { rows: [] };

    const list = this.entries();
    const known = list.filter((e) => e.known).length;
    this.index = Math.max(0, Math.min(this.index, list.length - 1));
    const sel = list[this.index];

    // header
    const close = { x: x + PW - 20, y: y + 6, w: 13, h: 13 };
    this.rects.close = close;
    drawPanel(ctx, close.x, close.y, close.w, close.h, 'paper');
    drawText(ctx, 'x', close.x + 4, close.y + 3, { color: P.frame });
    drawText(ctx, 'Stove', x + 9, y + 9, { color: P.frame });
    drawText(ctx, `${known}/${list.length} recipes known`, close.x - 6, y + 9, { color: P.textSoft, align: 'right' });

    // recipe list (left)
    const top = y + 24;
    const bottom = y + PH - 7;
    const lw = Math.max(110, Math.min(150, Math.floor((PW - 18) * 0.42)));
    const lx = x + 9;
    const rows = Math.max(1, Math.floor((bottom - top - 4) / ROW));
    drawPanel(ctx, lx, top, lw, rows * ROW + 4, 'slot');
    if (this.index < this.scroll) this.scroll = this.index;
    if (this.index >= this.scroll + rows) this.scroll = this.index - rows + 1;
    this.scroll = Math.max(0, Math.min(this.scroll, Math.max(0, list.length - rows)));
    for (let k = 0; k < rows; k++) {
      const i = this.scroll + k;
      const e = list[i];
      if (!e) break;
      const r = { x: lx + 2, y: top + 2 + k * ROW, w: lw - 4, h: ROW, i };
      this.rects.rows.push(r);
      if (i === this.index) drawPanel(ctx, r.x, r.y, r.w, r.h, 'select');
      if (e.known) {
        if (ITEMS[e.id]) drawItemIcon(ctx, e.id, r.x + 1, r.y + 1);
        const color = e.canCook ? P.text : P.textSoft;
        drawText(ctx, truncate(e.name, r.w - 24 - (e.canCook ? 8 : 0)), r.x + 20, r.y + 5, { color });
        if (e.canCook) {
          ctx.fillStyle = GOOD;
          ctx.fillRect(r.x + r.w - 6, r.y + 7, 3, 3);
        }
      } else {
        drawPanel(ctx, r.x + 2, r.y + 2, 14, 14, 'paper');
        drawText(ctx, '?', r.x + 7, r.y + 5, { color: P.textSoft });
        drawText(ctx, '???', r.x + 20, r.y + 5, { color: P.textSoft });
      }
    }
    if (list.length > rows) {
      if (this.scroll > 0) drawText(ctx, '\u25b2', lx + lw - 9, top - 9, { color: P.frame });
      if (this.scroll + rows < list.length) drawText(ctx, '\u25bc', lx + lw - 9, top + rows * ROW + 5, { color: P.frame });
    }

    // details (right)
    const dx = lx + lw + 5;
    const dw = x + PW - 9 - dx;
    this.drawDetail(ctx, dx, top, dw, bottom - top, sel);

    if (g.top === this) drawHintBar(ctx, g, [['up', 'Choose'], ['interact', 'Cook'], ['cancel', 'Close']], { mouse: null });
    panelOutro(ctx);
  }

  drawDetail(ctx, x, y, w, h, e) {
    drawPanel(ctx, x, y, w, h, 'paper');
    this.rects.button = null;
    if (!e) return;
    const px = x + 6;
    const pw = w - 12;
    let py = y + 5;
    if (!e.known) {
      drawText(ctx, '???', px, py, { color: P.textSoft });
      py += LINE_HEIGHT + 2;
      for (const l of wrap('A recipe you have not learned yet. Villagers sometimes send recipes with the morning post once you are friends.', pw)) {
        if (py + LINE_HEIGHT > y + h - 4) break;
        drawText(ctx, l, px, py, { color: P.textSoft });
        py += LINE_HEIGHT;
      }
      return;
    }
    // name + icon
    if (ITEMS[e.id]) {
      drawPanel(ctx, px - 1, py - 1, 20, 20, 'slot');
      drawItemIcon(ctx, e.id, px + 1, py + 1);
    }
    const nx = px + (ITEMS[e.id] ? 24 : 0);
    drawText(ctx, truncate(e.name, px + pw - nx), nx, py + 1, { color: P.text });
    drawText(ctx, `+${e.energy} energy`, nx, py + 1 + LINE_HEIGHT, { color: GOOD });
    py += 24;
    // buff
    if (e.buff) {
      for (const [k, mins] of Object.entries(e.buff)) {
        const b = BUFFS[k];
        if (!b) continue;
        const text = `${b.name} (${buffDuration(mins)}): ${b.desc}`;
        for (const l of wrap(text, pw).slice(0, 2)) {
          drawText(ctx, l, px, py, { color: '#4a6aa8' });
          py += LINE_HEIGHT;
        }
      }
      py += 2;
    }
    // ingredients
    drawText(ctx, 'Ingredients', px, py, { color: P.frame });
    py += LINE_HEIGHT + 1;
    const btnY = y + h - 18;
    for (const ing of e.ingredients) {
      if (py + 16 > btnY - 2) break;
      const icon = ITEMS[ing.key] ? ing.key : ITEMS[TAG_ICON[ing.key]] ? TAG_ICON[ing.key] : null;
      if (icon) drawItemIcon(ctx, icon, px, py);
      const count = ing.have == null ? `x${ing.need}` : `${Math.min(ing.have, 999)}/${ing.need}`;
      const color = ing.have == null ? P.text : ing.have >= ing.need ? GOOD : BAD;
      const cw = measure(count);
      drawText(ctx, truncate(ing.label, pw - 20 - cw - 6), px + 19, py + 4, { color: P.text });
      drawText(ctx, count, px + pw, py + 4, { color, align: 'right' });
      py += 17;
    }
    // button
    const label = 'Cook';
    const bw = measure(label) + 20;
    const r = { x: px + pw - bw, y: btnY, w: bw, h: 14 };
    this.rects.button = r;
    const dim = !e.canCook;
    drawPanel(ctx, r.x, r.y, r.w, r.h, dim ? 'slot' : 'select');
    drawText(ctx, label, r.x + Math.round(bw / 2), r.y + 3, { color: dim ? P.textSoft : P.text, align: 'center' });
    if (dim && e.live) drawText(ctx, truncate('Missing ingredients', pw - bw - 8), px, btnY + 3, { color: BAD });
  }
}
