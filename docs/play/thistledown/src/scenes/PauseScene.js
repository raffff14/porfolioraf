// Pause overlay: resume, save, world map, collections, settings, quit to title (with confirmation).
import { Menu } from '../ui/Menu.js';
import { drawPanel } from '../ui/frame.js';
import { drawText, wrap, LINE_HEIGHT } from '../gfx/font.js';
import { P } from '../gfx/palette.js';
import { formatPlayTime } from '../core/util.js';
import { uiSound } from '../ui/sounds.js';
import { SettingsScene } from './SettingsScene.js';
import { WorldMapScene } from './WorldMapScene.js';
import { CollectionsScene } from './CollectionsScene.js';
import { TitleScene } from './TitleScene.js';
import { panelIntro, panelOutro, closeScene } from '../ui/anim.js'; // P2-E

const QUIT_WARNING = 'Unsaved progress since your last save will be lost.';

export class PauseScene {
  constructor(game, playScene) {
    this.game = game;
    this.play = playScene;
    this.opaque = false;
    this.confirm = null;
    uiSound(game, 'ui_open'); // M8
    this.menu = new Menu(
      [
        { label: 'Resume', onSelect: () => closeScene(this.game, this) },
        { label: 'Save Game', onSelect: () => this.play.save() },
        { label: 'World Map', onSelect: () => this.game.push(new WorldMapScene(this.game, this.play.world)) },
        { label: 'Collections', onSelect: () => this.game.push(new CollectionsScene(this.game, this.play.world)) },
        { label: 'Settings', onSelect: () => this.game.push(new SettingsScene(this.game)) },
        { label: 'Quit to Title', onSelect: () => this.askQuit() },
      ],
      { width: 150, title: 'Paused' },
    );
  }

  askQuit() {
    this.confirm = new Menu(
      [
        { label: 'Quit to title', onSelect: () => this.game.transition(() => this.game.setScene(new TitleScene(this.game))) },
        { label: 'Keep playing', onSelect: () => (this.confirm = null) },
      ],
      { width: 170, title: 'Quit?' },
    );
    this.confirm.index = 1; // safe default
  }

  update(dt, { blocked } = {}) {
    if (blocked) return;
    const input = this.game.input;
    if (this.confirm) {
      if (input.pressed('cancel')) {
        uiSound(this.game, 'ui_back');
        this.confirm = null;
      } else this.confirm.update(input);
      return;
    }
    if (input.pressed('pause') || input.pressed('cancel')) {
      uiSound(this.game, 'ui_close');
      closeScene(this.game, this);
      return;
    }
    this.menu.update(input);
  }

  render(ctx) {
    const g = this.game;
    ctx.fillStyle = 'rgba(18,12,24,0.55)';
    ctx.fillRect(0, 0, g.width, g.height);
    panelIntro(ctx, this); // P2-E: gentle slide + fade in
    const mx = Math.round((g.width - this.menu.width) / 2);
    const my = Math.round((g.height - this.menu.height) / 2) - 8;
    this.menu.render(ctx, mx, my);

    const world = this.play?.world;
    if (world && g.top === this) {
      const info = `${world.map?.name || ''}   ${formatPlayTime(world.playTime || 0)} played`;
      drawText(ctx, info, g.width / 2, my + this.menu.height + 6, { color: P.parchment, align: 'center', shadow: P.outline });
    }

    if (this.confirm) {
      ctx.fillStyle = 'rgba(18,12,24,0.45)';
      ctx.fillRect(0, 0, g.width, g.height);
      const lines = wrap(QUIT_WARNING, 200);
      const bw = 220;
      const bh = lines.length * LINE_HEIGHT + 12;
      const total = bh + 4 + this.confirm.height;
      const bx = Math.round((g.width - bw) / 2);
      const by = Math.round((g.height - total) / 2);
      drawPanel(ctx, bx, by, bw, bh, 'wood');
      lines.forEach((l, i) => drawText(ctx, l, g.width / 2, by + 7 + i * LINE_HEIGHT, { color: P.text, align: 'center' }));
      this.confirm.render(ctx, Math.round((g.width - this.confirm.width) / 2), by + bh + 4);
    }
    panelOutro(ctx);
  }
}
