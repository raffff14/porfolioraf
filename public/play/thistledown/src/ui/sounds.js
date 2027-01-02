// M8 UI sounds: one call per scene tick plays the matching menu sound for this tick's input.
// Every call is guarded: with no audio (Node, tests, before the first click) nothing happens.

/** Play a UI sound through the game's audio, if there is any. */
export function uiSound(game, id, opts) {
  try {
    game?.sfx?.(id, opts);
  } catch {
    /* audio must never break a menu */
  }
}

/**
 * Menu-style feedback for scenes that read input themselves (not through Menu):
 * cancel → ui_back, confirm/click → ui_select, a nav step → ui_move. Call after the scene's `blocked` check.
 * opts: { move, select, back, click } booleans (default true) to leave out ones the scene voices itself.
 */
export function navSounds(game, { move = true, select = true, back = true, click = true } = {}) {
  const input = game?.input;
  if (!input || !game.sfx) return null;
  let id = null;
  if (back && (input.pressed?.('cancel') || input.pressed?.('pause'))) id = 'ui_back';
  else if (select && (input.confirmPressed?.() || (click && input.mouse?.clicked))) id = 'ui_select';
  else if (move && ['up', 'down', 'left', 'right'].some((d) => input.nav?.(d))) id = 'ui_move';
  if (id) uiSound(game, id);
  return id;
}
