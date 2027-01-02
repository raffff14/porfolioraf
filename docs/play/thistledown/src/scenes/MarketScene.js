// Your market stall (market day): set stacks from the bag out on the stall and price each one.
// Same widgets as the shipping bin: the bag grid on top, the six stall slots below, item details at the bottom.
// Buyers come through the market hours (World.marketTick); the takings land in the night ledger.
import { drawPanel } from '../ui/frame.js';
import { drawText } from '../gfx/font.js';
import { P } from '../gfx/palette.js';
import { pointInRect } from '../core/util.js';
import { ItemGrid, drawSlot, frameCell } from '../ui/ItemGrid.js';
import { drawHintBar, formatMoney, GOOD, BAD, drawQualityStars, qualityTextColor } from '../ui/Tooltip.js';
import { uiSound } from '../ui/sounds.js';
import { getItem, QUALITY } from '../data/items.js';
import { MARKET, PRICE_STEPS } from '../data/market.js';
import { panelIntro, panelOutro, closeScene } from '../ui/anim.js'; // P2-E
import { ShopScene } from './ShopScene.js'; // Phase 4
import { SHOPS } from '../data/shops.js';

const PW = 268;
const PH = 180;
const SLOT = 20;
const SLOT_GAP = 16;

export class MarketScene {
  constructor(game, world) {
    this.game = game;
    this.world = world;
    this.opaque = false;
    this.t = 0;
    this.grid = new ItemGrid(world.inventory, { cols: 12, rows: 3, tintRow: 0 });
    this.focus = 'grid'; // 'grid' | 'stall'
    this.index = 0; // stall slot under the cursor
    this.rects = { slots: [], prices: [] };
    this.bump = -1; // stall slot that just changed
    this.bumpT = 0;
    world.marketToday();
    uiSound(game, 'ui_open');
  }

  get display() {
    return this.world.mkt().display;
  }

  put(qty) {
    const s = this.grid.stack;
    if (!s) return;
    const r = this.world.marketPut(this.grid.slot, qty);
    if (!r.ok) {
      if (r.msg) this.game.toast(r.msg);
      uiSound(this.game, 'ui_error');
      return;
    }
    this.bump = r.slot;
    this.bumpT = 0.25;
    uiSound(this.game, 'place');
  }

  takeBack(i = this.index) {
    if (!this.display[i]) return;
    const r = this.world.marketTake(i);
    if (r.msg) this.game.toast(r.msg);
    uiSound(this.game, r.ok ? 'pickup' : 'ui_error');
  }

  price(i = this.index, dir = 1) {
    const d = this.display[i];
    if (!d) return;
    this.world.marketSetStep(i, (d.step + dir + PRICE_STEPS.length) % PRICE_STEPS.length);
    this.bump = i;
    this.bumpT = 0.2;
    uiSound(this.game, 'ui_move');
  }

  update(dt, { blocked } = {}) {
    this.t += dt;
    this.bumpT = Math.max(0, this.bumpT - dt);
    if (blocked) return;
    const input = this.game.input;
    if (input.pressed('cancel') || input.pressed('pause') || input.pressed('inventory')) {
      uiSound(this.game, 'ui_close');
      closeScene(this.game, this);
      return;
    }
    const m = input.mouse;
    const hov = this.grid.hover(input);
    if (hov >= 0 && (m.moved || m.clicked || m.rightClicked)) this.focus = 'grid';
    const overSlot = this.rects.slots.findIndex((r) => pointInRect(m.x, m.y, r));
    const overPrice = this.rects.prices.findIndex((r) => r && pointInRect(m.x, m.y, r));
    const overStall = overSlot >= 0 ? overSlot : overPrice;
    if (overStall >= 0 && (m.moved || m.clicked || m.rightClicked)) {
      this.focus = 'stall';
      this.index = overStall;
    }
    if (m.clicked || m.rightClicked) {
      if (hov >= 0) return this.put(m.clicked ? undefined : 1);
      if (overPrice >= 0) return this.price(overPrice, m.clicked ? 1 : -1);
      if (overSlot >= 0) return m.clicked ? this.takeBack(overSlot) : this.price(overSlot, 1);
    }
    if (this.focus === 'grid') {
      const out = this.grid.navigate(input);
      if (out === 'down') {
        this.focus = 'stall';
        this.index = Math.min(MARKET.slots - 1, Math.floor(((this.grid.index % this.grid.cols) / this.grid.cols) * MARKET.slots));
      } else if (input.confirmPressed()) this.put();
      else if (input.pressed('use')) this.put(1);
    } else {
      if (input.nav('up')) this.focus = 'grid';
      else if (input.nav('left')) this.index = (this.index + MARKET.slots - 1) % MARKET.slots;
      else if (input.nav('right')) this.index = (this.index + 1) % MARKET.slots;
      else if (input.confirmPressed()) this.takeBack();
      else if (input.pressed('use') || input.pressed('hotbarNext')) this.price(this.index, 1);
      else if (input.pressed('hotbarPrev')) this.price(this.index, -1);
    }
  }

  statusLine() {
    const w = this.world;
    const st = w.marketStatus();
    if (st === 'early') return { text: `Buyers from ${fmt(MARKET.open)}`, color: P.textSoft };
    if (st === 'open') return { text: `Open till ${fmt(MARKET.close)}`, color: GOOD };
    return { text: 'Packed up', color: BAD };
  }

  render(ctx) {
    const g = this.game;
    const w = this.world;
    ctx.fillStyle = 'rgba(18,12,24,0.5)';
    ctx.fillRect(0, 0, g.width, g.height);
    panelIntro(ctx, this); // P2-E: gentle slide + fade in
    const x = Math.round((g.width - PW) / 2);
    const y = Math.max(4, Math.round((g.height - PH) / 2) - 6);
    drawPanel(ctx, x, y, PW, PH, 'wood');
    const gx = x + Math.round((PW - this.grid.width) / 2);
    drawText(ctx, 'Your Market Stall', gx, y + 9, { color: P.frame });
    const st = this.statusLine();
    drawText(ctx, st.text, gx + this.grid.width, y + 9, { color: st.color, align: 'right' });
    this.grid.render(ctx, gx, y + 22, {
      active: this.focus === 'grid',
      selected: w.hotbar ?? -1,
      dim: (s) => !w.marketSellable(s.id),
      t: this.t,
    });

    // the stall: six slots with a price tag under each
    const sy = y + 22 + this.grid.height + 8;
    const rowW = MARKET.slots * SLOT + (MARKET.slots - 1) * SLOT_GAP;
    const sx = gx + Math.round((this.grid.width - rowW) / 2);
    ctx.fillStyle = P.parchmentDark;
    ctx.fillRect(gx, sy - 4, this.grid.width, 1);
    this.rects.slots = [];
    this.rects.prices = [];
    for (let i = 0; i < MARKET.slots; i++) {
      const d = this.display[i];
      const r = { x: sx + i * (SLOT + SLOT_GAP), y: sy + 2 - (this.bump === i && this.bumpT > 0 ? 1 : 0), w: SLOT, h: SLOT };
      this.rects.slots.push(r);
      drawSlot(ctx, r.x, r.y, d, { size: SLOT, tint: d ? 'rgba(247,215,116,0.22)' : null });
      if (this.focus === 'stall' && this.index === i) frameCell(ctx, r.x, r.y, SLOT, SLOT, Math.sin(this.t * 6) > 0 ? P.highlight : '#fff3c4');
      if (d) {
        const step = PRICE_STEPS[d.step] || PRICE_STEPS[1];
        const pr = { x: r.x - 6, y: r.y + SLOT + 2, w: SLOT + 12, h: 18 };
        this.rects.prices.push(pr);
        const col = step.mult > 1 ? P.goldDark : step.mult < 1 ? GOOD : P.text;
        drawText(ctx, step.label, r.x + SLOT / 2, pr.y + 1, { color: col, align: 'center' });
        drawText(ctx, formatMoney(w.marketPrice(d)), r.x + SLOT / 2, pr.y + 10, { color: P.textSoft, align: 'center' });
      } else {
        this.rects.prices.push(null);
        drawText(ctx, '-', r.x + SLOT / 2, r.y + SLOT + 6, { color: P.textSoft, align: 'center' });
      }
    }

    // today + details
    const ty = sy + SLOT + 26;
    const info = w.marketTodayInfo();
    drawText(ctx, `Sold ${info.sold}/${info.cap} today - till ${formatMoney(info.till)}`, gx, ty, { color: P.goldText });
    if (info.present) drawText(ctx, `${info.present} browsing`, gx + this.grid.width, ty, { color: P.textSoft, align: 'right' });
    const dy = ty + 12;
    ctx.fillStyle = P.parchmentDark;
    ctx.fillRect(gx, dy - 3, this.grid.width, 1);
    const shown = this.focus === 'stall' ? this.display[this.index] : this.grid.stack;
    if (shown) this.drawDetails(ctx, shown, gx, dy + 1, this.grid.width);
    else drawText(ctx, this.focus === 'stall' ? 'An empty spot on the stall.' : 'Pick something to set out.', gx, dy + 1, { color: P.textSoft });

    if (g.top === this) {
      drawHintBar(ctx, g, this.focus === 'stall'
        ? [['interact', 'Take back'], ['use', 'Price'], ['cancel', 'Close']]
        : [['interact', 'Set out stack'], ['use', 'Set out one'], ['cancel', 'Close']]);
    }
    panelOutro(ctx);
  }

  drawDetails(ctx, s, x, y, width) {
    const w = this.world;
    const it = getItem(s.id);
    if (!it) return;
    const q = s.quality ? `${QUALITY[s.quality]?.name || ''} ` : '';
    const nw = drawText(ctx, `${q}${it.name}`, x, y, { color: s.quality ? qualityTextColor(s.quality) : P.text }); // P2-E: card colours
    if (s.quality) drawQualityStars(ctx, s.quality, x + nw + 3 + s.quality * 6, y);
    if (!w.marketSellable(s.id)) {
      drawText(ctx, 'Not for a market stall.', x + width, y, { color: P.textSoft, align: 'right' });
      return;
    }
    const value = w.marketValue(s.id, s.quality || 0);
    const onStall = this.focus === 'stall';
    const dem = w.marketDemand(s.id);
    const word = dem.mult >= 1.25 ? 'Brisk' : dem.mult >= 0.95 ? 'Steady' : 'Slow';
    drawText(ctx, `Demand: ${word}`, x + width, y, { color: dem.mult >= 0.95 ? GOOD : P.textSoft, align: 'right' });
    drawText(ctx, onStall ? `Bin ${formatMoney(value)}, asking ${formatMoney(w.marketPrice(s))}` : `Bin value ${formatMoney(value)}`, x, y + 10, { color: P.goldText });
    if (dem.notes.length) drawText(ctx, dem.notes[0], x + width, y + 10, { color: P.textSoft, align: 'right' });
  }
}

function fmt(m) {
  const h = Math.floor(m / 60);
  return `${((h + 11) % 12) + 1}${m % 60 ? `:${String(m % 60).padStart(2, '0')}` : ''} ${h < 12 ? 'am' : 'pm'}`;
}

/** Phase 4: Bram's river cart. The shop counter with this week's stock, where the find of the week can sell out. */
export class RiverCartScene extends ShopScene {
  constructor(game, world) {
    super(game, world, 'market_trader');
    this.stock = world.marketCartEntries(); // this week's few, not the whole pool
    const scene = this;
    this.shop = {
      ...SHOPS.market_trader,
      get greeting() {
        const e = scene.entry;
        return e?.find ? `Find of the week: ${e.left === 1 ? 'the only one left' : `${e.left} left`}.` : SHOPS.market_trader.greeting;
      },
    };
  }

  get maxQty() {
    return Math.min(super.maxQty, this.entry?.find ? this.entry.left : Infinity);
  }

  purchase() {
    const e = this.entry;
    if (!e?.find) return super.purchase();
    this.qty = Math.max(1, Math.min(this.qty, e.left));
    const had = this.world.money;
    super.purchase();
    if (this.world.money >= had) return; // nothing was sold
    e.left = this.world.marketFindSold(Math.round((had - this.world.money) / e.price));
    if (e.left > 0) this.qty = Math.max(1, Math.min(this.qty, this.maxQty));
    else {
      this.stock = this.world.marketCartEntries();
      this.index = Math.max(0, Math.min(this.stock.length - 1, this.index));
      this.qty = 1;
    }
  }
}
