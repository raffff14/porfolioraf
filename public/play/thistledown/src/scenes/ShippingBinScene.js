// Shipping bin: drop stacks from the backpack into world.shipping (sold overnight).
// The last stack dropped in can be taken back out.
import { drawPanel } from '../ui/frame.js';
import { drawText } from '../gfx/font.js';
import { P } from '../gfx/palette.js';
import { pointInRect } from '../core/util.js';
import { ItemGrid, drawSlot, frameCell } from '../ui/ItemGrid.js';
import { drawItemDetails, drawHintBar, formatMoney } from '../ui/Tooltip.js';
import { getItem, sellPrice } from '../data/items.js';
import { panelIntro, panelOutro, closeScene } from '../ui/anim.js'; // P2-E

const PW = 256;
const PH = 190;

export const canShip = (id) => {
  const it = getItem(id);
  return !!it && it.category !== 'tool' && it.price > 0;
};

export class ShippingBinScene {
  constructor(game, world) {
    this.game = game;
    this.world = world;
    if (!Array.isArray(world.shipping)) world.shipping = [];
    this.opaque = false;
    this.t = 0;
    this.grid = new ItemGrid(world.inventory, { cols: 12, rows: 3, tintRow: 0 });
    this.focus = 'grid'; // 'grid' | 'bin'
    this.rects = {};
    this.bump = 0;
  }

  get last() {
    const s = this.world.shipping;
    return s.length ? s[s.length - 1] : null;
  }

  get binValue() {
    return this.world.shipping.reduce((n, s) => n + sellPrice(s.id, s.quality, s.qty), 0);
  }

  ship(qty) {
    const slot = this.grid.slot;
    const s = this.world.inventory.slots[slot];
    if (!s) return;
    if (!canShip(s.id)) {
      this.game.toast(getItem(s.id)?.category === 'tool' ? "You'll need that tomorrow." : 'Nobody will buy that.');
      return;
    }
    const taken = this.world.inventory.take(slot, qty);
    if (!taken) return;
    const last = this.last;
    if (last && last.id === taken.id && last.quality === taken.quality) last.qty += taken.qty;
    else this.world.shipping.push(taken);
    this.bump = 0.25;
    this.game.bus?.emit?.('item:shipped', { ...taken });
  }

  takeBack() {
    const last = this.last;
    if (!last) return;
    const left = this.world.inventory.add(last.id, last.qty, last.quality);
    if (left === last.qty) {
      this.game.toast('Your backpack is full.');
      return;
    }
    if (left > 0) last.qty = left;
    else this.world.shipping.pop();
    this.game.bus?.emit?.('item:unshipped', { id: last.id, qty: last.qty - left });
  }

  update(dt, { blocked } = {}) {
    this.t += dt;
    this.bump = Math.max(0, this.bump - dt);
    if (blocked) return;
    const input = this.game.input;
    if (input.pressed('cancel') || input.pressed('pause') || input.pressed('inventory')) {
      closeScene(this.game, this);
      return;
    }
    const m = input.mouse;
    const hov = this.grid.hover(input);
    if (hov >= 0 && (m.moved || m.clicked || m.rightClicked)) this.focus = 'grid';
    const overBin = this.rects.bin && pointInRect(m.x, m.y, this.rects.bin);
    if (overBin && (m.moved || m.clicked)) this.focus = 'bin';
    if (m.clicked || m.rightClicked) {
      if (hov >= 0) {
        this.ship(m.clicked ? undefined : 1);
        return;
      }
      if (overBin && m.clicked) {
        this.takeBack();
        return;
      }
    }
    if (this.focus === 'grid') {
      if (this.grid.navigate(input) === 'down') this.focus = 'bin';
      else if (input.confirmPressed()) this.ship();
      else if (input.pressed('use')) this.ship(1);
    } else {
      if (input.nav('up')) this.focus = 'grid';
      else if (input.confirmPressed()) this.takeBack();
    }
  }

  render(ctx) {
    const g = this.game;
    ctx.fillStyle = 'rgba(18,12,24,0.5)';
    ctx.fillRect(0, 0, g.width, g.height);
    panelIntro(ctx, this); // P2-E: gentle slide + fade in
    const x = Math.round((g.width - PW) / 2);
    const y = Math.max(4, Math.round((g.height - PH) / 2) - 6);
    drawPanel(ctx, x, y, PW, PH, 'wood');
    const gx = x + 20;
    drawText(ctx, 'Shipping Bin', gx, y + 9, { color: P.frame });
    drawText(ctx, 'collected overnight', x + PW - 20, y + 9, { color: P.textSoft, align: 'right' });
    this.grid.render(ctx, gx, y + 22, {
      active: this.focus === 'grid',
      selected: this.world.hotbar ?? -1,
      dim: (s) => !canShip(s.id),
      t: this.t,
    });

    // bin slot + running value
    const by = y + 22 + this.grid.height + 8;
    const bin = { x: gx, y: by - (this.bump > 0 ? 1 : 0), w: 20, h: 20 };
    this.rects.bin = bin;
    drawSlot(ctx, bin.x, bin.y, this.last, { size: 20 });
    if (this.focus === 'bin') frameCell(ctx, bin.x, bin.y, 20, 20, P.highlight);
    const count = this.world.shipping.reduce((n, s) => n + s.qty, 0);
    drawText(ctx, this.last ? 'Last in (take back)' : 'The bin is empty', gx + 26, by + 2, { color: P.text });
    drawText(ctx, `${count} item${count === 1 ? '' : 's'} - worth ${formatMoney(this.binValue)}`, gx + 26, by + 12, { color: P.goldText });

    // details
    const dy = by + 28;
    ctx.fillStyle = P.parchmentDark;
    ctx.fillRect(gx, dy - 4, this.grid.width, 1);
    const shown = this.focus === 'bin' ? this.last : this.grid.stack;
    if (shown) drawItemDetails(ctx, shown, gx, dy, this.grid.width, { maxLines: 2, world: this.world, maxY: y + PH - 6 });

    if (g.top === this) {
      drawHintBar(ctx, g, [
        ['interact', this.focus === 'bin' ? 'Take back' : 'Ship stack'],
        ['use', 'Ship one'],
        ['cancel', 'Close'],
      ]);
    }
    panelOutro(ctx);
  }
}
