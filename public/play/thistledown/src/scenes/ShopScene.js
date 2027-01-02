// Shop counter: seasonal stock list, item details, quantity picker, buy.
// P2-E: hover rows, a scroll bar, the shared item card, a quantity stepper with Max, and one price colour rule
// (gold = you can afford it, red = you can't).
import { drawPanel, drawButton, drawScrollbar, drawMoreArrows } from '../ui/frame.js';
import { drawText, wrap, fitText, measure } from '../gfx/font.js';
import { panelIntro, panelOutro, closeScene } from '../ui/anim.js'; // P2-E
import { P } from '../gfx/palette.js';
import { navSounds, uiSound } from '../ui/sounds.js';
import { pointInRect } from '../core/util.js';
import { drawItemIcon } from '../gfx/icons.js';
import { getItem } from '../data/items.js';
import { SHOPS, stockFor } from '../data/shops.js';
import { buy } from '../systems/Economy.js';
import { drawItemDetails, drawHintBar, formatMoney, BAD } from '../ui/Tooltip.js';

const PW = 300;
const PH = 196;
const ROW = 18;
const ROWS = 8;
const MAX_QTY = 99;

export class ShopScene {
  constructor(game, world, shopId) {
    this.game = game;
    this.world = world;
    this.shopId = shopId;
    this.shop = SHOPS[shopId] || { name: 'Shop', greeting: '', stock: [] };
    this.opaque = false;
    this.index = 0;
    this.scroll = 0;
    this.qty = 1;
    this.flash = 0;
    this.rects = {};
    const season = world.clock?.seasonKey || 'spring';
    this.stock = stockFor(shopId, season, world.dayIndex?.()).filter((e) => getItem(e.item));
  }

  get entry() {
    return this.stock[this.index] || null;
  }

  get maxQty() {
    const e = this.entry;
    if (!e) return 0;
    if (!(e.price > 0)) return MAX_QTY;
    return Math.max(0, Math.min(MAX_QTY, Math.floor((this.world.money || 0) / e.price)));
  }

  select(i) {
    if (i === this.index) return;
    this.index = Math.max(0, Math.min(this.stock.length - 1, i));
    this.qty = 1;
  }

  changeQty(d) {
    const max = Math.max(1, this.maxQty);
    this.qty = ((this.qty - 1 + d) % max + max) % max + 1;
  }

  purchase() {
    const e = this.entry;
    if (!e) return;
    const qty = Math.max(1, this.qty);
    const res = buy(this.world, this.world.inventory, e, qty);
    const name = getItem(e.item)?.name || e.item;
    if (res.ok) {
      this.flash = 0.6;
      this.game.bus?.emit?.('item:gained', { id: e.item, qty, source: 'shop' });
      this.game.bus?.emit?.('shop:bought', { shop: this.shopId, id: e.item, qty, price: e.price * qty });
      this.qty = Math.max(1, Math.min(this.qty, this.maxQty));
      uiSound(this.game, 'coin'); // M8
    } else if (uiSound(this.game, 'ui_error'), res.reason === 'money') this.game.toast(`Not enough money for ${qty > 1 ? `${qty} x ` : ''}${name}.`);
    else if (res.reason === 'space') this.game.toast('Your backpack is full.');
    else this.game.toast("You can't buy that right now.");
  }

  update(dt, { blocked } = {}) {
    this.flash = Math.max(0, this.flash - dt);
    if (blocked) return;
    const input = this.game.input;
    navSounds(this.game, { select: false }); // M8: a purchase plays coin or ui_error itself
    if (input.pressed('cancel') || input.pressed('pause')) {
      closeScene(this.game, this);
      return;
    }
    if (!this.stock.length) {
      if (input.confirmPressed()) closeScene(this.game, this);
      return;
    }
    const m = input.mouse;
    if (input.nav('up')) this.select((this.index - 1 + this.stock.length) % this.stock.length);
    if (input.nav('down')) this.select((this.index + 1) % this.stock.length);
    if (input.nav('left')) this.changeQty(-1);
    if (input.nav('right')) this.changeQty(1);
    if (input.pressed('hotbarPrev')) this.qty = 1;
    if (input.pressed('hotbarNext')) this.qty = Math.max(1, this.maxQty);
    if (m.wheel) this.select(Math.max(0, Math.min(this.stock.length - 1, this.index + m.wheel)));

    for (const r of this.rects.rows || []) {
      if (pointInRect(m.x, m.y, r) && (m.moved || m.clicked)) this.select(r.i);
    }
    if (m.clicked) {
      if (this.rects.minus && pointInRect(m.x, m.y, this.rects.minus)) this.changeQty(-1);
      else if (this.rects.plus && pointInRect(m.x, m.y, this.rects.plus)) this.changeQty(1);
      else if (this.rects.max && pointInRect(m.x, m.y, this.rects.max)) this.qty = Math.max(1, this.maxQty);
      else if (this.rects.buy && pointInRect(m.x, m.y, this.rects.buy)) this.purchase();
    }
    if (input.confirmPressed()) this.purchase();

    if (this.index < this.scroll) this.scroll = this.index;
    if (this.index >= this.scroll + ROWS) this.scroll = this.index - ROWS + 1;
    this.scroll = Math.max(0, Math.min(Math.max(0, this.stock.length - ROWS), this.scroll));
  }

  render(ctx) {
    const g = this.game;
    const m = g.input?.mouse;
    const mouseOn = (r) => !!r && !!m && g.input.lastDevice === 'mouse' && pointInRect(m.x, m.y, r);
    ctx.fillStyle = 'rgba(18,12,24,0.5)';
    ctx.fillRect(0, 0, g.width, g.height);
    panelIntro(ctx, this);
    const x = Math.round((g.width - PW) / 2);
    const y = Math.max(4, Math.round((g.height - PH) / 2) - 6);
    const money = this.world.money || 0;
    drawPanel(ctx, x, y, PW, PH, 'wood');
    const moneyText = formatMoney(money);
    drawText(ctx, moneyText, x + PW - 12, y + 9, { color: P.goldText, align: 'right' });
    drawText(ctx, fitText(this.shop.name, PW - 36 - measure(moneyText)), x + 12, y + 9, { color: P.frame });
    if (this.shop.greeting) drawText(ctx, fitText(wrap(this.shop.greeting, PW - 24)[0], PW - 24), x + 12, y + 21, { color: P.textSoft });

    const lx = x + 12;
    const ly = y + 34;
    const lw = 170;
    drawPanel(ctx, lx, ly, lw, ROW * ROWS + 4, 'slot');
    this.rects.rows = [];
    if (!this.stock.length) drawText(ctx, 'Nothing for sale this season.', lx + 6, ly + 8, { color: P.textSoft });
    const scrolls = this.stock.length > ROWS;
    for (let k = 0; k < ROWS; k++) {
      const i = this.scroll + k;
      const e = this.stock[i];
      if (!e) break;
      const r = { x: lx + 2, y: ly + 2 + k * ROW, w: lw - 4 - (scrolls ? 4 : 0), h: ROW, i };
      this.rects.rows.push(r);
      const afford = money >= e.price;
      if (i === this.index) drawPanel(ctx, r.x, r.y, r.w, r.h, 'select');
      else if (mouseOn(r)) drawPanel(ctx, r.x, r.y, r.w, r.h, 'hover');
      const a0 = ctx.globalAlpha;
      if (!afford) ctx.globalAlpha = a0 * 0.55;
      drawItemIcon(ctx, e.item, r.x + 1, r.y + 1, {});
      ctx.globalAlpha = a0;
      const priceText = formatMoney(e.price);
      const pw = measure(priceText);
      drawText(ctx, fitText(getItem(e.item).name, r.w - 26 - pw - 6), r.x + 20, r.y + 6, { color: afford ? P.text : P.textDisabled });
      drawText(ctx, priceText, r.x + r.w - 4, r.y + 6, { color: afford ? P.goldText : BAD, align: 'right' });
    }
    if (scrolls) {
      drawScrollbar(ctx, lx + lw - 5, ly + 3, ROW * ROWS - 2, this.scroll, ROWS, this.stock.length);
      drawMoreArrows(ctx, lx + lw / 2, ly, ly + ROW * ROWS + 4, this.scroll > 0, this.scroll + ROWS < this.stock.length, g.time || 0);
    }

    const e = this.entry;
    const dx = lx + lw + 10;
    const dw = x + PW - 12 - dx;
    if (e) {
      // quantity stepper + total + buy button, pinned to the bottom of the column
      const qy = y + PH - 54;
      let cy = drawItemDetails(ctx, { id: e.item, qty: 1, quality: 0 }, dx, ly, dw, { showPrice: false, maxLines: 5, world: this.world, maxY: qy - 12 });
      cy += 2;
      if (cy + 10 <= qy - 2) drawText(ctx, `In bag: ${this.world.inventory.count(e.item)}`, dx, cy, { color: P.textSoft });

      const minus = { x: dx, y: qy, w: 13, h: 13 };
      const plus = { x: dx + dw - 13 - 22, y: qy, w: 13, h: 13 };
      const maxB = { x: dx + dw - 20, y: qy, w: 20, h: 13 };
      this.rects.minus = minus;
      this.rects.plus = plus;
      this.rects.max = maxB;
      drawButton(ctx, minus, null, { hover: mouseOn(minus) });
      drawButton(ctx, plus, null, { hover: mouseOn(plus) });
      drawButton(ctx, maxB, 'Max', { hover: mouseOn(maxB), disabled: this.maxQty <= 1 });
      drawText(ctx, '\u25c0', minus.x + 4, minus.y + 3, { color: P.frame });
      drawText(ctx, '\u25b6', plus.x + 5, plus.y + 3, { color: P.frame });
      const mid = (minus.x + minus.w + plus.x) / 2;
      drawPanel(ctx, minus.x + minus.w + 2, qy, plus.x - minus.x - minus.w - 4, 13, 'slot');
      drawText(ctx, `\u00d7${this.qty}`, mid, qy + 3, { color: P.text, align: 'center' });
      const total = e.price * this.qty;
      const afford = money >= total;
      const totalText = afford ? `Total ${formatMoney(total)}` : `Need ${formatMoney(total - money)} more`;
      drawText(ctx, fitText(totalText, dw), dx + dw / 2, qy + 18, { color: afford ? P.goldText : BAD, align: 'center' });
      const btn = { x: dx, y: y + PH - 24, w: dw, h: 14 };
      this.rects.buy = btn;
      const label = this.flash > 0 ? 'Thank you!' : afford ? 'Buy' : "Can't afford";
      drawButton(ctx, btn, label, { focus: afford, disabled: !afford, hover: mouseOn(btn) });
    }

    if (g.top === this) {
      drawHintBar(ctx, g, [
        ['interact', 'Buy'],
        [['left', 'right'], 'Qty'],
        ['hotbarNext', 'Max'],
        ['cancel', 'Leave'],
      ]);
    }
    panelOutro(ctx);
  }
}
