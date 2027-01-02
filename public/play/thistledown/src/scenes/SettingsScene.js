// Settings overlay: display, fullscreen, minimap, autosave, audio (M8), controls. Works over the title or the game.
import { Menu } from '../ui/Menu.js';
import { drawText } from '../gfx/font.js';
import { P } from '../gfx/palette.js';
import { ControlsScene } from './ControlsScene.js';
import { AudioSettingsScene } from './AudioSettingsScene.js';
import { uiSound } from '../ui/sounds.js';
import { panelIntro, panelOutro, closeScene } from '../ui/anim.js'; // P2-E

const MAX_SCALE = 6;

export class SettingsScene {
  constructor(game) {
    this.game = game;
    this.opaque = false;
    const s = () => this.game.settings;
    const onOff = (v) => (v ? 'On' : 'Off');
    const cycleScale = (dir) => {
      const cur = s().data.scale || 0;
      const next = (cur + dir + MAX_SCALE + 1) % (MAX_SCALE + 1);
      s().set('scale', next);
      this.game.resize();
    };
    const toggle = (key) => () => s().set(key, !s().data[key]);
    const fullscreen = () => this.game.setFullscreen(!s().data.fullscreen);
    this.menu = new Menu(
      [
        {
          label: 'Display scale',
          value: () => (s().data.scale ? `${s().data.scale}x` : `Auto (${this.game.scale}x)`),
          onLeft: () => cycleScale(-1),
          onRight: () => cycleScale(1),
          hint: 'Bigger pixels. Auto fits about 270 pixels of height.',
        },
        { label: 'Fullscreen', value: () => onOff(s().data.fullscreen), onSelect: fullscreen, onLeft: fullscreen, onRight: fullscreen },
        {
          label: 'Minimap',
          value: () => onOff(s().data.minimap),
          onSelect: toggle('minimap'),
          onLeft: toggle('minimap'),
          onRight: toggle('minimap'),
        },
        {
          label: 'Autosave',
          value: () => onOff(s().data.autosave),
          onSelect: toggle('autosave'),
          onLeft: toggle('autosave'),
          onRight: toggle('autosave'),
          hint: 'Saves automatically when you move between areas.',
        },
        {
          label: 'Screen shake',
          value: () => onOff(s().data.screenShake !== false),
          onSelect: () => s().set('screenShake', s().data.screenShake === false),
          onLeft: () => s().set('screenShake', s().data.screenShake === false),
          onRight: () => s().set('screenShake', s().data.screenShake === false),
          hint: 'A small camera shake on big hits. Turn off if motion bothers you.',
        },
        {
          label: 'Morning card',
          value: () => onOff(s().data.morningCard !== false),
          onSelect: () => s().set('morningCard', s().data.morningCard === false),
          onLeft: () => s().set('morningCard', s().data.morningCard === false),
          onRight: () => s().set('morningCard', s().data.morningCard === false),
          hint: "Each morning: weather, luck, birthdays, festivals and what's worth doing.",
        },
        { label: 'Audio', onSelect: () => this.game.push(new AudioSettingsScene(this.game)), hint: 'Music, sound effects and ambience volume.' },
        { label: 'Controls', onSelect: () => this.game.push(new ControlsScene(this.game)), hint: 'Remap keyboard controls.' },
        { label: 'Back', onSelect: () => closeScene(this.game, this) },
      ],
      { width: 220, title: 'Settings' },
    );
  }

  update(dt, { blocked } = {}) {
    if (blocked) return;
    const input = this.game.input;
    if (input.pressed('cancel')) {
      uiSound(this.game, 'ui_back');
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
    const my = Math.round((g.height - this.menu.height) / 2) - 6;
    this.menu.render(ctx, mx, my);
    const hint = this.menu.hint;
    if (hint && g.top === this) drawText(ctx, hint, g.width / 2, my + this.menu.height + 6, { color: P.parchment, align: 'center', shadow: P.outline });
    panelOutro(ctx);
  }
}
