// Phase 4 festival menus: building a kite (shape, tail, paper) and sewing a square (material, colour, pattern).
// Called from the festival station menu (interactions.js runFestival). The rules live in World (festWorld.js).
import { ConfirmScene } from '../scenes/ConfirmScene.js';
import { KITE_SHAPES, KITE_TAILS, KITE_PAPERS, QUILT_COLORS, QUILT_PATTERNS } from '../data/festivalYears.js';

const LEAVE = { label: 'Not now', value: null };

/** One question after another; `done` gets the answers. "Not now" at any point stops, and nothing is spent. */
function ask(game, questions, done, answers = []) {
  const q = questions[answers.length];
  if (!q) return done(...answers);
  game.push(new ConfirmScene(game, {
    title: q.title,
    options: [...q.options, LEAVE],
    onChoose: (v) => v && ask(game, questions, done, [...answers, v]),
  }));
}

const choices = (table) => Object.entries(table).map(([value, d]) => ({ label: d.hint ? `${d.name}: ${d.hint}` : d.name, value }));

export function festMenu(scene, choice) {
  const { game, world: w } = scene;
  const tell = (r) => {
    if (r.msg) game.toast?.(r.msg, 3.4);
    game.sfx?.(r.ok ? 'place' : 'ui_error');
  };
  if (choice === 'kite_build') {
    const ready = w.canBuildKite();
    if (!ready.ok) return tell(ready);
    ask(game, [
      { title: 'Which shape?', options: choices(KITE_SHAPES) },
      { title: 'Which tail?', options: choices(KITE_TAILS) },
      { title: 'Which paper?', options: choices(KITE_PAPERS) },
    ], (shape, tail, paper) => tell(w.buildKite(shape, tail, paper)));
  } else if (choice === 'quilt_sew') {
    const ready = w.canSewSquare();
    if (!ready.ok) return tell(ready);
    ask(game, [
      { title: 'What will you sew with?', options: ready.stuff.map((s) => ({ label: s.label, value: s.id })) },
      { title: 'Which colour?', options: choices(QUILT_COLORS) },
      { title: 'Which pattern?', options: choices(QUILT_PATTERNS) },
    ], (stuff, color, pattern) => tell(w.sewSquare(stuff, color, pattern)));
  }
}
