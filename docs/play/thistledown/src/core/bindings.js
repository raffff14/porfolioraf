// Input actions and default bindings. Pure data + pure helpers (testable in Node).

/** Actions players may remap, in the order the Controls screen lists them. */
export const REMAPPABLE = ['up', 'down', 'left', 'right', 'interact', 'use', 'run', 'inventory', 'hotbarPrev', 'hotbarNext', 'map', 'pause', 'mute'];

export const ACTION_LABELS = {
  up: 'Move up',
  down: 'Move down',
  left: 'Move left',
  right: 'Move right',
  interact: 'Interact / Confirm',
  use: 'Use tool / item',
  run: 'Run (hold)',
  inventory: 'Inventory',
  hotbarPrev: 'Previous item',
  hotbarNext: 'Next item',
  map: 'World map',
  pause: 'Pause menu',
  mute: 'Mute sound', // M8
  cancel: 'Back',
  debug: 'Debug overlay',
};

export const DEFAULT_KEYS = {
  up: ['KeyW', 'ArrowUp'],
  down: ['KeyS', 'ArrowDown'],
  left: ['KeyA', 'ArrowLeft'],
  right: ['KeyD', 'ArrowRight'],
  interact: ['KeyE', 'Space'],
  use: ['KeyC', 'KeyJ'],
  run: ['ShiftLeft', 'ShiftRight'],
  inventory: ['KeyI', 'KeyB'],
  hotbarPrev: ['KeyQ'],
  hotbarNext: ['KeyR'],
  map: ['KeyM'],
  pause: ['Escape', 'Tab'],
  mute: ['KeyN'], // M8
  // System actions: fixed so menus can never become unusable.
  confirm: ['Enter', 'NumpadEnter'],
  cancel: ['Escape', 'Backspace'],
  debug: ['F3'],
};

/** Standard-mapping gamepad buttons. */
export const PAD_BUTTONS = {
  interact: [0], // A
  confirm: [0],
  cancel: [1], // B
  use: [2], // X
  run: [7], // RT (hold)
  inventory: [3], // Y
  hotbarPrev: [4], // LB
  hotbarNext: [5], // RB
  map: [8], // Back/Select
  pause: [9], // Start
  up: [12],
  down: [13],
  left: [14],
  right: [15],
};

export function defaultKeys() {
  return JSON.parse(JSON.stringify(DEFAULT_KEYS));
}

/**
 * Bind `code` as the primary key of `action`. If another remappable action used that code it is
 * removed there (and the old primary moved over), so no key ever drives two remappable actions.
 * Returns a new bindings object.
 */
export function rebind(keys, action, code) {
  const next = JSON.parse(JSON.stringify(keys));
  const oldPrimary = next[action]?.[0];
  for (const other of REMAPPABLE) {
    if (other === action) continue;
    const idx = next[other].indexOf(code);
    if (idx !== -1) {
      next[other].splice(idx, 1);
      if (oldPrimary && !next[other].includes(oldPrimary) && idx === 0) next[other].unshift(oldPrimary);
    }
  }
  const list = (next[action] || []).filter((c) => c !== code);
  list.unshift(code);
  next[action] = list.slice(0, 2);
  return next;
}

const NAMED = {
  Space: 'Space', Enter: 'Enter', Escape: 'Esc', Backspace: 'Bksp', Tab: 'Tab',
  ShiftLeft: 'L-Shift', ShiftRight: 'R-Shift', ControlLeft: 'L-Ctrl', ControlRight: 'R-Ctrl',
  AltLeft: 'L-Alt', AltRight: 'R-Alt', ArrowUp: 'Up', ArrowDown: 'Down', ArrowLeft: 'Left', ArrowRight: 'Right',
  NumpadEnter: 'Num Enter',
};

export function keyLabel(code) {
  if (!code) return '-';
  if (NAMED[code]) return NAMED[code];
  if (code.startsWith('Key')) return code.slice(3);
  if (code.startsWith('Digit')) return code.slice(5);
  if (code.startsWith('Numpad')) return 'Num ' + code.slice(6);
  return code;
}
