// P2-E: gentle open/close motion for overlay panels (a short slide up + fade in, and the reverse on close).
// Short and skippable: any key, click or pad press during the close finishes it at once. A scene that has
// never been drawn (Node tests, a scene popped in the same tick) closes instantly, so logic never waits on it.
//
// Use in a scene:  render(ctx) { dim the screen...; panelIntro(ctx, this); ...draw panels...; panelOutro(ctx); }
//                  close:       closeScene(this.game, this)            (instead of this.game.pop(this))

export const OPEN_TIME = 0.14;
export const CLOSE_TIME = 0.09;
const SLIDE = 6;

/** Ease-out cubic, clamped to 0..1. */
export const easeOut = (p) => 1 - (1 - Math.max(0, Math.min(1, p))) ** 3;

/** { alpha, dy } for a scene at game time `now` (pure: used by tests). */
export function panelMotion(state, now) {
  if (!state) return { alpha: 1, dy: 0 };
  if (state.closeAt != null) {
    const p = easeOut((now - state.closeAt) / CLOSE_TIME);
    return { alpha: 1 - p, dy: Math.round(p * (SLIDE / 2)) };
  }
  const p = easeOut((now - state.openAt) / OPEN_TIME);
  return { alpha: 0.25 + 0.75 * p, dy: Math.round((1 - p) * SLIDE) };
}

const nowOf = (game) => (Number.isFinite(game?.time) ? game.time : 0);

/**
 * Start drawing a scene's panels with the open/close motion applied. Pair with panelOutro(ctx).
 * Draw the screen dimming before this call so the dim never slides.
 */
export function panelIntro(ctx, scene) {
  const game = scene.game;
  let st = scene.uiMotion;
  if (!st) {
    st = { openAt: nowOf(game), closeAt: null };
    scene.uiMotion = st;
  }
  ctx.save();
  const m = panelMotion(st, nowOf(game));
  if (m.alpha < 1) ctx.globalAlpha *= Math.max(0, m.alpha);
  if (m.dy) ctx.translate(0, m.dy);
}

export function panelOutro(ctx) {
  ctx.restore();
}

/**
 * Close an overlay with a short fade. `done` defaults to popping the scene. Runs `done` straight away when the
 * scene was never drawn, or when it is not the top scene.
 */
export function closeScene(game, scene, done = () => game.pop(scene)) {
  const st = scene.uiMotion;
  if (!st || game?.top !== scene || !(CLOSE_TIME > 0)) {
    done();
    return;
  }
  if (st.closeAt != null) return; // already closing
  st.closeAt = nowOf(game);
  const own = Object.prototype.hasOwnProperty.call(scene, 'update');
  const update = scene.update;
  const finish = () => {
    if (scene.update === hold) {
      if (own) scene.update = update;
      else delete scene.update;
    }
    scene.uiMotion = null; // opened again later, it animates in again
    done();
  };
  // While closing, the scene takes no input; any press skips the rest of the motion.
  function hold() {
    const input = game.input;
    const skip = input?.confirmPressed?.() || input?.pressed?.('cancel') || input?.pressed?.('pause') || input?.mouse?.clicked;
    if (skip || nowOf(game) - st.closeAt >= CLOSE_TIME - 1e-6) finish();
  }
  scene.update = hold;
}
