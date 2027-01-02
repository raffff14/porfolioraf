import { Input } from './Input.js';
import { Settings } from './Settings.js';
import { SaveManager, MemoryStorage } from './SaveManager.js';
import { EventBus } from './EventBus.js';
import { drawText, wrapLines, LINE_HEIGHT } from '../gfx/font.js';
import { drawPanel } from '../ui/frame.js';
import { AudioEngine, AudioDirector } from '../audio/index.js'; // M8
import { VERSION } from './version.js'; // M9

const STEP = 1 / 60;
const TARGET_HEIGHT = 270;

function pickStorage() {
  try {
    const k = '__th_probe__';
    window.localStorage.setItem(k, '1');
    window.localStorage.removeItem(k);
    return window.localStorage;
  } catch {
    return new MemoryStorage();
  }
}

/**
 * Owns the canvas, the fixed-step loop, the scene stack and global services.
 * Scenes: { update(dt), render(ctx), enter?(), exit?(), opaque?: boolean }
 */
export class Game {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.storage = pickStorage();
    this.settings = new Settings(this.storage);
    this.saves = new SaveManager(this.storage);
    this.bus = new EventBus();
    this.input = new Input(this.settings);
    this.input.attachMouse(canvas, (cx, cy) => this.toInternal(cx, cy));
    this.scenes = [];
    this.time = 0;
    this.width = 480;
    this.height = 270;
    this.scale = 1;
    this.fade = null;
    this.toasts = [];
    this.debug = false;
    this.fps = 60;
    this.session = null; // { slot } once a game is running

    // M8 audio: silent until the first key/click/pad press (browser autoplay rules), paused while hidden
    this.audio = new AudioEngine({ settings: this.settings });
    this.audioDirector = new AudioDirector(this, this.audio);
    this.sfx = (id, opts) => this.audio.play(id, opts);
    const unlock = () => this.audio.unlock();
    window.addEventListener('keydown', unlock, { capture: true });
    window.addEventListener('pointerdown', unlock, { capture: true });
    document.addEventListener('visibilitychange', () => (document.hidden ? this.audio.suspend() : this.audio.resume()));

    this.resize();
    window.addEventListener('resize', () => this.resize());
    document.addEventListener('fullscreenchange', () => {
      const fs = !!document.fullscreenElement;
      if (this.settings.data.fullscreen !== fs) this.settings.set('fullscreen', fs);
      this.resize();
    });
  }

  resize() {
    const dpr = window.devicePixelRatio || 1;
    const devW = Math.floor(window.innerWidth * dpr);
    const devH = Math.floor(window.innerHeight * dpr);
    const fixed = this.settings.data.scale;
    const auto = Math.max(1, Math.round(devH / TARGET_HEIGHT));
    const scale = fixed > 0 ? Math.max(1, Math.min(fixed, Math.floor(devH / 180) || 1)) : auto;
    this.scale = scale;
    this.dpr = dpr;
    this.width = Math.ceil(devW / scale);
    this.height = Math.ceil(devH / scale);
    this.canvas.width = this.width;
    this.canvas.height = this.height;
    this.canvas.style.width = `${(this.width * scale) / dpr}px`;
    this.canvas.style.height = `${(this.height * scale) / dpr}px`;
    this.ctx.imageSmoothingEnabled = false;
    for (const s of this.scenes) s.resize?.(this.width, this.height);
  }

  toInternal(clientX, clientY) {
    const r = this.canvas.getBoundingClientRect();
    return {
      x: Math.floor(((clientX - r.left) / r.width) * this.width),
      y: Math.floor(((clientY - r.top) / r.height) * this.height),
    };
  }

  setFullscreen(on) {
    try {
      if (on && !document.fullscreenElement) document.documentElement.requestFullscreen?.().catch(() => {});
      if (!on && document.fullscreenElement) document.exitFullscreen?.().catch(() => {});
    } catch {
      /* not allowed without a gesture: setting stays as-is */
    }
    this.settings.set('fullscreen', on);
  }

  // ---- scene stack --------------------------------------------------------
  get top() {
    return this.scenes[this.scenes.length - 1];
  }

  push(scene) {
    this.scenes.push(scene);
    scene.game = this;
    scene.enter?.();
    this.input.flush();
    return scene;
  }

  pop(scene) {
    const idx = scene ? this.scenes.lastIndexOf(scene) : this.scenes.length - 1;
    if (idx < 0) return;
    const [removed] = this.scenes.splice(idx, 1);
    removed.exit?.();
    this.input.flush();
    this.top?.resume?.();
  }

  /** Replace the whole stack. */
  setScene(scene) {
    while (this.scenes.length) this.scenes.pop().exit?.();
    this.push(scene);
  }

  /** Fade to black, run mid(), fade back in. Input is blocked meanwhile. */
  transition(mid, { duration = 0.22 } = {}) {
    if (this.fade) return false;
    this.fade = { t: 0, duration, phase: 'out', mid };
    return true;
  }

  get busy() {
    return !!this.fade;
  }

  toast(text, seconds = 2.2) {
    this.toasts.push({ text, t: seconds, total: seconds });
  }

  // ---- loop ---------------------------------------------------------------
  start() {
    let last = performance.now();
    let acc = 0;
    let fpsAcc = 0;
    let fpsFrames = 0;
    const frame = (now) => {
      let dt = (now - last) / 1000;
      last = now;
      if (dt > 0.25) dt = 0.25; // tab was hidden
      acc += dt;
      fpsAcc += dt;
      fpsFrames++;
      if (fpsAcc >= 0.5) {
        this.fps = Math.round(fpsFrames / fpsAcc);
        fpsAcc = 0;
        fpsFrames = 0;
      }
      let steps = 0;
      try {
        while (acc >= STEP && steps < 5) {
          this.tick(STEP);
          acc -= STEP;
          steps++;
        }
        if (steps === 5) acc = 0;
        this.render();
      } catch (err) {
        this.crash(err); // M9: stop cleanly with the crash screen instead of a frozen frame
        return;
      }
      requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  }

  /**
   * M9 crash screen. The last real save is never touched (the state may be broken). An emergency copy of
   * this moment is kept in storage and can be downloaded and then loaded with Import on the save slots.
   */
  crash(err) {
    if (this.crashed) return;
    this.crashed = err || new Error('Unknown error');
    try {
      this.audio?.suspend();
    } catch {
      /* ignore */
    }
    let rescue = null;
    try {
      const play = this.scenes.find((sc) => sc.world && typeof sc.world.serialize === 'function');
      if (play) {
        const w = play.world;
        rescue = this.saves.exportState(w.serialize(), { slot: play.slot, name: w.profileInfo?.name, farm: w.profileInfo?.farmName, date: w.clock?.dateLabel?.(), money: w.money });
        if (rescue.ok) this.storage.setItem('thistledown.rescue', rescue.text);
      }
    } catch {
      rescue = null;
    }
    showCrashScreen(this.crashed, rescue?.ok ? rescue : null);
  }

  tick(dt) {
    this.time += dt;
    this.input.beginTick(dt);
    if (this.input.pressed('debug')) this.debug = !this.debug;
    if (this.input.pressed('mute')) { // M8
      const muted = !this.settings.data.muted;
      this.settings.set('muted', muted);
      this.audio.setMuted(muted);
      this.toast(muted ? 'Sound off' : 'Sound on', 1.4);
    }
    if (!this.audio.ready && this.input.lastDevice === 'gamepad') this.audio.unlock();

    if (this.fade) {
      const f = this.fade;
      f.t += dt;
      if (f.phase === 'out' && f.t >= f.duration) {
        f.phase = 'in';
        f.t = 0;
        f.mid?.();
        this.input.flush();
      } else if (f.phase === 'in' && f.t >= f.duration) {
        this.fade = null;
      }
      // World keeps animating but takes no input during a fade.
      this.top?.update?.(dt, { blocked: true });
    } else {
      this.top?.update?.(dt, { blocked: false });
    }

    this.audioDirector.update(dt, this.scenes.find((sc) => sc.world && sc.renderer)?.world ?? null); // M8 music, ambience, footsteps
    for (const t of this.toasts) t.t -= dt;
    this.toasts = this.toasts.filter((t) => t.t > 0);
    this.input.endTick();
  }

  render() {
    const ctx = this.ctx;
    ctx.imageSmoothingEnabled = false;
    let from = this.scenes.length - 1;
    while (from > 0 && !this.scenes[from].opaque) from--;
    if (from < 0 || !this.scenes.length) {
      ctx.fillStyle = '#171220';
      ctx.fillRect(0, 0, this.width, this.height);
    }
    for (let i = Math.max(0, from); i < this.scenes.length; i++) this.scenes[i].render(ctx);

    // Toasts: stacked upward from just above the HUD hotbar, clear of the clock panel and minimap
    let ty = this.height - 66;
    for (const t of [...this.toasts].reverse()) {
      const alpha = Math.min(1, t.t / 0.3, (t.total - t.t) / 0.15 + 0.2);
      ctx.globalAlpha = Math.max(0, alpha);
      // a message too long for the window wraps (three lines at most) and pushes the stack up
      const lines = wrapLines(t.text, this.width - 32, 3);
      const w = lines.length > 1 ? this.width - 16 : Math.min(this.width - 16, 16 + t.text.length * 6);
      const h = 20 + (lines.length - 1) * LINE_HEIGHT;
      const y = ty - (h - 20);
      drawPanel(ctx, Math.floor((this.width - w) / 2), y, w, h, 'dark');
      lines.forEach((line, i) => drawText(ctx, line, Math.floor(this.width / 2), y + 6 + i * LINE_HEIGHT, { color: '#f8ecd0', align: 'center' }));
      ctx.globalAlpha = 1;
      ty = y - 24;
    }

    if (this.fade) {
      const f = this.fade;
      const p = Math.min(1, f.t / f.duration);
      ctx.fillStyle = `rgba(15,10,20,${f.phase === 'out' ? p : 1 - p})`;
      ctx.fillRect(0, 0, this.width, this.height);
    }
  }
}

/** M9: friendly crash panel (HTML over the canvas, so it works whatever state the canvas code is in). */
export function showCrashScreen(err, rescue) {
  const doc = globalThis.document;
  const el = doc?.getElementById('boot-error');
  if (!el) return;
  const details = `Thistledown Hollow ${VERSION}\n${err?.stack || err}`;
  el.textContent = '';
  el.style.display = 'block';
  const add = (tag, text, css = '') => {
    const n = doc.createElement(tag);
    if (text) n.textContent = text;
    if (css) n.style.cssText = css;
    el.appendChild(n);
    return n;
  };
  const btn = (label, fn) => {
    const b = add('button', label, 'margin:12px 10px 0 0;padding:6px 14px;font:inherit;color:#171220;background:#f3d27a;border:2px solid #6e4a2e;cursor:pointer');
    b.onclick = fn;
    return b;
  };
  add('h2', 'Something went wrong, and the game stopped.', 'font:bold 18px monospace;margin:0 0 12px');
  add('div', 'Your last save is safe: nothing was written over it.');
  if (rescue) add('div', 'A copy of the game as it was just now has been kept too. To use it, download it, reload, then on the save slots press C (pad X, or right-click) and choose Import.');
  const row = add('div');
  el.appendChild(row);
  btn('Reload the game', () => globalThis.location?.reload());
  if (rescue) {
    btn('Download the emergency copy', () => {
      const url = URL.createObjectURL(new Blob([rescue.text], { type: 'application/json' }));
      const a = doc.createElement('a');
      a.href = url;
      a.download = rescue.filename;
      doc.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    });
  }
  btn('Copy error details', () => globalThis.navigator?.clipboard?.writeText(details).catch(() => {}));
  add('pre', details, 'margin-top:18px;font:11px monospace;opacity:0.65;white-space:pre-wrap;max-height:40vh;overflow:auto');
}
