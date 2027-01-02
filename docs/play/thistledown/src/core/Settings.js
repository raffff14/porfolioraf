import { defaultKeys, DEFAULT_KEYS } from './bindings.js';

const KEY = 'thistledown.settings';

export const SETTINGS_DEFAULTS = {
  scale: 0, // 0 = auto
  fullscreen: false,
  minimap: true,
  autosave: true,
  volume: { master: 0.8, music: 0.6, sfx: 0.8, ambience: 0.6 }, // M8
  muted: false,
  screenShake: true, // gentle camera shake on big hits (gfx/juice.js)
  morningCard: true, // the Today card after waking (scenes/TodayScene.js)
  keys: null, // filled with defaultKeys()
};

export class Settings {
  constructor(storage) {
    this.storage = storage;
    this.data = { ...SETTINGS_DEFAULTS, keys: defaultKeys() };
    this.load();
  }

  load() {
    try {
      const raw = this.storage?.getItem(KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw);
      this.data = { ...this.data, ...parsed };
      // Merge keys so newly added actions always have defaults.
      const keys = defaultKeys();
      for (const action of Object.keys(DEFAULT_KEYS)) {
        if (Array.isArray(parsed.keys?.[action]) && parsed.keys[action].length) keys[action] = parsed.keys[action];
      }
      this.data.keys = keys;
      // M8: volumes stay numbers in 0..1 whatever the stored value was
      const v = { ...SETTINGS_DEFAULTS.volume };
      for (const k of Object.keys(v)) if (Number.isFinite(parsed.volume?.[k])) v[k] = Math.max(0, Math.min(1, parsed.volume[k]));
      this.data.volume = v;
      this.data.muted = parsed.muted === true;
      this.data.screenShake = parsed.screenShake !== false; // older settings files have no key: on
      this.data.morningCard = parsed.morningCard !== false;
    } catch {
      this.data = { ...SETTINGS_DEFAULTS, keys: defaultKeys() };
    }
  }

  save() {
    try {
      this.storage?.setItem(KEY, JSON.stringify(this.data));
    } catch {
      /* storage full or unavailable: settings stay in memory */
    }
  }

  set(key, value) {
    this.data[key] = value;
    this.save();
  }
}
