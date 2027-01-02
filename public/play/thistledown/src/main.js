import { Game } from './core/Game.js';
import { TitleScene } from './scenes/TitleScene.js';
import { showCrashScreen } from './core/Game.js';

// M9: one crash screen for everything; once the game is running it also keeps an emergency copy
function showBootError(err) {
  if (window.__game) window.__game.crash(err);
  else showCrashScreen(err, null);
}

window.addEventListener('error', (e) => showBootError(e.error || e.message));
window.addEventListener('unhandledrejection', (e) => showBootError(e.reason));

try {
  const canvas = document.getElementById('game');
  const game = new Game(canvas);
  window.__game = game;
  game.setScene(new TitleScene(game));
  game.start();
  canvas.focus();
} catch (err) {
  showBootError(err);
}
