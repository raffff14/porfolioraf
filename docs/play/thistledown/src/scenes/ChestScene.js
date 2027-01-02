// Chest storage: chest grid above, backpack below. Same hand rules as the backpack,
// plus quick-move of a whole stack to the other side (Inventory key / gamepad Y / Shift+click).
import { drawPanel, drawButton } from '../ui/frame.js';
import { drawText } from '../gfx/font.js';
import { P } from '../gfx/palette.js';
import { navSounds, uiSound } from '../ui/sounds.js';
import { pointInRect } from '../core/util.js';
import { ItemGrid, Hand, drawHeld, quickMove } from '../ui/ItemGrid.js';
import { drawItemTooltip, drawHintBar } from '../ui/Tooltip.js';
import { panelIntro, panelOutro, closeScene } from '../ui/anim.js'; // P2-E

const PW = 256;

export class ChestScene {
  constructor(game, world, chest, { title = 'Chest' } = {}) {
    this.game = game;
    this.world = world;
    this.chest = chest;
    this.title = title;
    this.opaque = false;
    this.t = 0;
    this.hand = new Hand();
    const rows = Math.max(1, Math.ceil(chest.slots.length / 12));
    this.chestGrid = new ItemGrid(chest, { cols: 12, rows });
    this.invGrid = new ItemGrid(world.inventory, { cols: 12, rows: 3, tintRow: 0 });
    this.focus = 'chest'; // 'chest' | 'inv' | 'sortChest' | 'sortInv'
    this.rects = {};
  }

  get PH() {
    return 26 + this.chestGrid.height + 8 + this.invGrid.height + 26;
  }

  gridFor(focus) {
    return focus === 'chest' ? this.chestGrid : focus === 'inv' ? this.invGrid : null;
  }

  close() {
    if (!this.hand.stow(this.world.inventory, this.chest)) {
      this.game.toast('No room to put that down.');
      return;
    }
    this.game.bus?.emit?.('chest:closed', {});
    closeScene(this.game, this);
  }

  quick(grid) {
    const other = grid === this.chestGrid ? this.world.inventory : this.chest;
    if (!quickMove(grid.inventory, grid.slot, other)) {
      if (grid.stack) this.game.toast(grid === this.chestGrid ? 'Your backpack is full.' : 'The chest is full.');
    }
  }

  sort(which) {
    this.hand.stow(this.world.inventory, this.chest);
    (which === 'chest' ? this.chest : this.world.inventory).sort();
  }

  update(dt, { blocked } = {}) {
    this.t += dt;
    if (blocked) return;
    const input = this.game.input;
    navSounds(this.game); // M8
    if (input.pressed('cancel') || input.pressed('pause')) {
      this.close();
      return;
    }
    const m = input.mouse;
    // Mouse over grids
    for (const [key, grid] of [['chest', this.chestGrid], ['inv', this.invGrid]]) {
      const i = grid.hover(input);
      if (i < 0) continue;
      if (m.moved || m.clicked || m.rightClicked) this.focus = key;
      if (m.clicked) {
        if (input.down('run') && this.hand.empty) this.quick(grid);
        else this.hand.primary(grid.inventory, grid.slot);
        return;
      }
      if (m.rightClicked) {
        this.hand.secondary(grid.inventory, grid.slot);
        return;
      }
    }
    for (const key of ['sortChest', 'sortInv']) {
      const r = this.rects[key];
      if (!r || !pointInRect(m.x, m.y, r)) continue;
      if (m.moved) this.focus = key;
      if (m.clicked) {
        this.focus = key;
        this.sort(key === 'sortChest' ? 'chest' : 'inv');
        return;
      }
    }

    // Keyboard / gamepad
    const grid = this.gridFor(this.focus);
    if (grid) {
      const exit = grid.navigate(input);
      if (exit === 'down' && grid === this.chestGrid) {
        this.focus = 'inv';
        this.invGrid.index = this.chestGrid.index % 12;
      } else if (exit === 'up' && grid === this.invGrid) {
        this.focus = 'chest';
        this.chestGrid.index = Math.min(this.chestGrid.count - 1, (this.chestGrid.rows - 1) * 12 + (this.invGrid.index % 12));
      } else if (exit === 'up' && grid === this.chestGrid) this.focus = 'sortChest';
      else if (exit === 'down' && grid === this.invGrid) this.focus = 'sortInv';
      else if (input.pressed('inventory')) {
        if (this.hand.empty) this.quick(grid);
      } else if (input.confirmPressed()) this.hand.primary(grid.inventory, grid.slot);
      else if (input.pressed('use')) this.hand.secondary(grid.inventory, grid.slot);
    } else {
      if (this.focus === 'sortChest' && input.nav('down')) this.focus = 'chest';
      else if (this.focus === 'sortInv' && input.nav('up')) this.focus = 'inv';
      else if (input.confirmPressed()) this.sort(this.focus === 'sortChest' ? 'chest' : 'inv');
    }
  }

  render(ctx) {
    const g = this.game;
    ctx.fillStyle = 'rgba(18,12,24,0.5)';
    ctx.fillRect(0, 0, g.width, g.height);
    panelIntro(ctx, this); // P2-E: gentle slide + fade in
    const PH = this.PH;
    const x = Math.round((g.width - PW) / 2);
    const y = Math.max(4, Math.round((g.height - PH) / 2) - 6);
    drawPanel(ctx, x, y, PW, PH, 'wood');
    const gx = x + 20;

    drawText(ctx, this.title, gx, y + 9, { color: P.frame });
    this.rects.sortChest = this.button(ctx, gx + this.chestGrid.width - 40, y + 6, 40, 'Sort', this.focus === 'sortChest');
    this.chestGrid.render(ctx, gx, y + 22, { active: this.focus === 'chest', t: this.t });

    const iy = y + 22 + this.chestGrid.height + 8;
    ctx.fillStyle = P.parchmentDark;
    ctx.fillRect(gx, iy - 5, this.chestGrid.width, 1);
    this.invGrid.render(ctx, gx, iy, { active: this.focus === 'inv', selected: this.world.hotbar ?? -1, t: this.t });
    const by = iy + this.invGrid.height + 6;
    drawText(ctx, 'Backpack', gx, by + 4, { color: P.frame });
    this.rects.sortInv = this.button(ctx, gx + this.invGrid.width - 40, by, 40, 'Sort', this.focus === 'sortInv');

    const grid = this.gridFor(this.focus);
    const cursor = grid ? grid.cellRect(grid.index) : this.rects[this.focus];
    if (this.hand.stack) drawHeld(ctx, this.hand.stack, g.input, cursor);
    else if (grid?.stack && g.top === this) drawItemTooltip(ctx, grid.stack, cursor.x + cursor.w + 4, cursor.y + cursor.h + 2, g.width, g.height, { world: this.world });

    if (g.top === this) {
      drawHintBar(ctx, g, [
        ['interact', 'Pick up/place'],
        ['use', 'Split'],
        ['inventory', 'Move stack'],
        ['cancel', 'Close'],
      ], { mouse: 'Shift+click: move' });
    }
    panelOutro(ctx);
  }

  button(ctx, x, y, w, label, on) {
    const r = { x, y, w, h: 14 };
    const m = this.game.input?.mouse;
    return drawButton(ctx, r, label, { focus: on, hover: !!m && this.game.input.lastDevice === 'mouse' && pointInRect(m.x, m.y, r) }); // P2-E
  }
}
