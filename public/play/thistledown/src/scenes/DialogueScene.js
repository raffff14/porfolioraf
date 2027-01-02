// Dialogue box overlay: typewriter text, speaker tab, multiple lines, close callback.
// Optional portrait (M3): { portrait: look } shows a framed face beside the box; each line may be a
// string or { text, emotion, speaker, portrait } (per-line speaker / portrait override; portrait: null hides it).
// P2: a line may carry choices: [{ label, points, flag?, neutral?, reply }]. When it has been read, a small menu
// offers the replies; the picked reply's boxes play next. onChoice(line, index) applies effects and returns the
// reply boxes (default: choice.reply). Cancel picks the neutral reply, so a choice can never trap the player.
import { drawText, measure, wrap, LINE_HEIGHT } from '../gfx/font.js';
import { drawPanel } from '../ui/frame.js';
import { P } from '../gfx/palette.js';
import { uiSound } from '../ui/sounds.js';
import { portraitFor, PORTRAIT_SIZE } from '../gfx/portraits.js';
import { Menu } from '../ui/Menu.js';
import { neutralChoice } from '../systems/Talk.js';

const CHARS_PER_SECOND = 45;
const PORTRAIT_BOX = PORTRAIT_SIZE + 8; // 48: portrait plus a 4px frame margin
const NARROW = 300; // below this width the portrait sits above the box

function normalize(line) {
  if (line && typeof line === 'object' && !Array.isArray(line)) {
    const out = { text: String(line.text ?? '...') };
    if (line.emotion) out.emotion = line.emotion;
    if (line.speaker) out.speaker = line.speaker;
    if ('portrait' in line) out.portrait = line.portrait;
    if (Array.isArray(line.choices) && line.choices.length) out.choices = line.choices;
    if (line.ask) out.ask = line.ask;
    return out;
  }
  return { text: String(line) };
}

export class DialogueScene {
  constructor(game, { lines = [], speaker = null, onClose = null, portrait = null, onChoice = null } = {}) {
    this.game = game;
    this.opaque = false;
    this.entries = lines.length ? lines.map(normalize) : [{ text: '...' }];
    this.lines = this.entries.map((e) => e.text); // kept for callers/tests that read .lines
    this.speaker = speaker;
    this.portrait = portrait;
    this.onClose = onClose;
    this.onChoice = onChoice;
    this.menu = null; // P2: reply menu while a choice is open
    this.index = 0;
    this.shown = 0;
    this.closed = false;
  }

  get entry() {
    return this.entries[this.index];
  }

  /** Look to show for the current line, or null. */
  get currentPortrait() {
    const e = this.entry;
    return e && 'portrait' in e ? e.portrait : this.portrait;
  }

  get portraitSide() {
    return !!this.currentPortrait && this.game.width >= NARROW;
  }

  get boxWidth() {
    return Math.min(this.game.width - 16, 440);
  }

  /** Width available for text (narrower when the portrait sits beside the box). */
  get textWidth() {
    return this.boxWidth - (this.portraitSide ? PORTRAIT_BOX + 4 : 0);
  }

  get wrapped() {
    return wrap(this.lines[this.index], this.textWidth - 24);
  }

  get fullLength() {
    return this.wrapped.reduce((n, l) => n + l.length, 0);
  }

  get done() {
    return this.shown >= this.fullLength;
  }

  /** P2: the current line still waits for the player's reply. */
  get awaitingChoice() {
    const e = this.entry;
    return !!e?.choices && !e.answered;
  }

  openChoices() {
    const e = this.entry;
    const width = Math.max(96, ...e.choices.map((c) => measure(c.label) + 30));
    this.menu = new Menu(e.choices.map((c, i) => ({ label: c.label, onSelect: () => this.choose(i) })), { width: Math.min(width, this.game.width - 16) });
  }

  /** Pick reply i of the current line: apply it, splice its boxes in after this line, move on. */
  choose(i) {
    const e = this.entry;
    if (!e?.choices || e.answered) return;
    e.answered = true;
    this.menu = null;
    let reply;
    try {
      reply = this.onChoice ? this.onChoice(e, i) : e.choices[i]?.reply;
    } catch {
      reply = e.choices[i]?.reply; // effects failing never strands the conversation
    }
    const boxes = (Array.isArray(reply) ? reply : []).map(normalize);
    this.entries.splice(this.index + 1, 0, ...boxes);
    this.lines = this.entries.map((x) => x.text);
    this.next();
  }

  next() {
    if (this.awaitingChoice) return this.openChoices();
    if (this.index < this.lines.length - 1) {
      this.index++;
      this.shown = 0;
      uiSound(this.game, 'dialogue_blip'); // M8: one blip per line
    } else {
      this.close();
    }
  }

  close() {
    if (this.closed) return;
    this.closed = true;
    this.game.pop(this);
    this.onClose?.();
  }

  update(dt, { blocked } = {}) {
    if (blocked || this.closed) return;
    const input = this.game.input;
    if (!this.blipped) {
      this.blipped = true;
      uiSound(this.game, 'dialogue_blip');
    }
    if (this.menu) {
      // P2: reply menu. Cancel picks the neutral reply.
      if (input.pressed('cancel')) {
        uiSound(this.game, 'ui_back');
        this.choose(neutralChoice(this.entry.choices));
        return;
      }
      this.menu.update(input);
      return;
    }
    if (!this.done) this.shown = Math.min(this.fullLength, this.shown + dt * CHARS_PER_SECOND);
    if (this.done && this.awaitingChoice) {
      this.openChoices(); // the replies appear as soon as the question has been read
      return;
    }
    if (input.pressed('cancel')) {
      if (!this.done) this.shown = this.fullLength;
      else if (this.awaitingChoice) this.openChoices();
      else if (this.index < this.lines.length - 1) {
        // skip ahead, but stop at the next unanswered choice (P2)
        const stop = this.entries.findIndex((x, k) => k > this.index && x.choices && !x.answered);
        this.index = stop >= 0 ? stop : this.lines.length - 1;
        this.shown = this.fullLength;
      } else {
        uiSound(this.game, 'ui_close');
        this.close();
      }
      return;
    }
    if (input.confirmPressed() || input.mouse.clicked) {
      if (!this.done) this.shown = this.fullLength;
      else this.next();
    }
  }

  render(ctx) {
    const g = this.game;
    const lines = this.wrapped;
    const look = this.currentPortrait;
    const side = this.portraitSide;
    const full = this.boxWidth;
    const w = this.textWidth;
    const h = Math.max(side ? PORTRAIT_BOX : 46, lines.length * LINE_HEIGHT + 22);
    const left = Math.round((g.width - full) / 2);
    const x = side ? left + PORTRAIT_BOX + 4 : left;
    const y = g.height - h - 8;

    if (look) {
      // beside the box (bottom-aligned), or above its left end on narrow screens
      const px = left;
      const py = side ? y + h - PORTRAIT_BOX : y - PORTRAIT_BOX - (this.speakerName ? 16 : 4);
      drawPanel(ctx, px, py, PORTRAIT_BOX, PORTRAIT_BOX, 'wood');
      ctx.drawImage(portraitFor(look, this.entry.emotion || 'neutral'), px + 4, py + 4);
    }

    const speaker = this.speakerName;
    if (speaker) {
      const sw = measure(speaker) + 16;
      drawPanel(ctx, x + 10, y - 13, sw, 17, 'wood');
      drawText(ctx, speaker, x + 18, y - 7, { color: P.frame });
    }
    drawPanel(ctx, x, y, w, h, 'wood');

    let remaining = Math.floor(this.shown);
    lines.forEach((line, i) => {
      if (remaining <= 0) return;
      const part = line.slice(0, remaining);
      remaining -= line.length;
      drawText(ctx, part, x + 12, y + 11 + i * LINE_HEIGHT, { color: P.text });
    });

    if (this.lines.length > 1) {
      drawText(ctx, `${this.index + 1}/${this.lines.length}`, x + w - 10, y + h - 14, { color: P.textSoft, align: 'right' });
    }
    if (this.menu) {
      this.menu.render(ctx, Math.max(4, x + w - this.menu.width), Math.max(4, y - this.menu.height - (speaker ? 16 : 3)));
    } else if (this.done && Math.floor(g.time * 2.5) % 2 === 0) {
      const ax = this.lines.length > 1 ? x + w - 34 : x + w - 16;
      drawText(ctx, '\u25bc', ax, y + h - 15, { color: P.frame });
    }
  }

  get speakerName() {
    return this.entry?.speaker || this.speaker;
  }
}
