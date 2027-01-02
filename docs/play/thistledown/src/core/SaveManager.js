import { hashString } from './util.js';

export const SAVE_VERSION = 2;
export const SLOT_COUNT = 3;
const PREFIX = 'thistledown.save.';
const BACKUPS = 2; // M8: two rolling previous-good copies per slot (.bak, .bak2)
const EXPORT_FORMAT = 'thistledown-hollow-save';

/**
 * Migrations: key = version being upgraded FROM. Each returns the payload at version+1.
 * Add an entry here whenever SAVE_VERSION is bumped.
 */
const MIGRATIONS = {
  // v1 → v2 (Stage 1): time, money, inventory, farming. World.load() fills every missing key with
  // new-game defaults (starter kit, Spring 1), so the migration only marks the upgrade.
  1: (state) => ({ ...state, migratedFrom: 1 }),
};

export function migrate(envelope) {
  let { version, state } = envelope;
  if (typeof version !== 'number' || version > SAVE_VERSION) throw new Error(`Unsupported save version ${version}`);
  while (version < SAVE_VERSION) {
    const step = MIGRATIONS[version];
    if (!step) throw new Error(`No migration from save version ${version}`);
    state = step(state);
    version += 1;
  }
  return { ...envelope, version, state };
}

function checksum(stateJson) {
  return hashString(stateJson).toString(16);
}

/** Validates the shape every save must have. */
function validate(state) {
  if (!state || typeof state !== 'object') throw new Error('Save state missing');
  if (typeof state.mapId !== 'string') throw new Error('Save state has no map');
  if (!Number.isFinite(state.x) || !Number.isFinite(state.y)) throw new Error('Save state has no position');
  return state;
}

const isQuota = (e) => e && (e.name === 'QuotaExceededError' || e.code === 22 || e.code === 1014 || /quota/i.test(e.message || ''));

/**
 * Slot-based persistence with a checksum and two previous-good backups per slot.
 * `storage` is anything with getItem/setItem/removeItem (localStorage, or a Map wrapper in tests).
 * Nothing here throws into the game: failures come back as { ok: false, msg }.
 */
export class SaveManager {
  constructor(storage) {
    this.storage = storage;
  }

  /** backup: false/0 = the save itself, true/1 = .bak, 2 = .bak2 */
  key(slot, backup = false) {
    const n = backup === true ? 1 : backup || 0;
    return `${PREFIX}${slot}${n ? `.bak${n > 1 ? n : ''}` : ''}`;
  }

  get(k) {
    try {
      return this.storage.getItem(k);
    } catch {
      return null;
    }
  }

  /** Push the current good copies down the backup chain (main → .bak → .bak2). */
  rotate(slot) {
    const chain = [this.get(this.key(slot)), ...Array.from({ length: BACKUPS }, (_, i) => this.get(this.key(slot, i + 1)))];
    const good = chain.filter((raw) => raw && this.parse(raw));
    for (let i = 0; i < BACKUPS && i < good.length; i++) this.storage.setItem(this.key(slot, i + 1), good[i]);
  }

  /** Store a finished envelope text as the slot's save, then read it back to be sure. */
  commit(slot, text) {
    try {
      this.rotate(slot);
      this.storage.setItem(this.key(slot), text);
      const back = this.get(this.key(slot));
      if (back !== text || !this.parse(back)) return { ok: false, msg: 'The save could not be read back. Your previous save is kept as a backup.' };
      return { ok: true, msg: null };
    } catch (e) {
      return { ok: false, msg: isQuota(e) ? 'Browser storage is full - the game was not saved. Export a save or clear space.' : `Saving failed: ${e?.message || e}` };
    }
  }

  /** → { ok, msg, envelope } */
  write(slot, state, meta = {}) {
    let envelope;
    let text;
    try {
      const stateJson = JSON.stringify(state);
      envelope = { version: SAVE_VERSION, savedAt: Date.now(), meta, checksum: checksum(stateJson), state };
      text = JSON.stringify(envelope);
    } catch (e) {
      return { ok: false, msg: `Saving failed: ${e?.message || e}`, envelope: null };
    }
    return { ...this.commit(slot, text), envelope };
  }

  /** Returns a verified, migrated envelope or null. */
  parse(raw) {
    try {
      const env = typeof raw === 'string' ? JSON.parse(raw) : raw;
      if (!env || typeof env !== 'object') return null;
      if (env.checksum !== checksum(JSON.stringify(env.state))) return null;
      const migrated = migrate(env);
      validate(migrated.state);
      return migrated;
    } catch {
      return null;
    }
  }

  /**
   * Load a slot. Falls back to the newest good backup if the main save is corrupt.
   * Returns { envelope, recovered } or null when the slot is empty/unreadable.
   */
  read(slot) {
    const main = this.get(this.key(slot));
    if (main) {
      const env = this.parse(main);
      if (env) return { envelope: env, recovered: false };
    }
    for (let i = 1; i <= BACKUPS; i++) {
      const bak = this.get(this.key(slot, i));
      const env = bak && this.parse(bak);
      if (!env) continue;
      try {
        this.storage.setItem(this.key(slot), bak); // restore the good copy
      } catch {
        /* storage full: still load from the backup */
      }
      return { envelope: env, recovered: true };
    }
    return null;
  }

  /** Slot summary for menus: {slot, empty, corrupt, meta, savedAt, recovered}. */
  summary(slot) {
    const hasAny = [0, 1, 2].some((i) => this.get(this.key(slot, i)));
    if (!hasAny) return { slot, empty: true };
    const res = this.read(slot);
    if (!res) return { slot, empty: false, corrupt: true };
    return { slot, empty: false, corrupt: false, meta: res.envelope.meta, savedAt: res.envelope.savedAt, recovered: res.recovered };
  }

  anySaves() {
    for (let i = 1; i <= SLOT_COUNT; i++) {
      const s = this.summary(i);
      if (!s.empty && !s.corrupt) return true;
    }
    return false;
  }

  remove(slot) {
    for (let i = 0; i <= BACKUPS; i++) {
      try {
        this.storage.removeItem(this.key(slot, i));
      } catch {
        /* ignore */
      }
    }
  }

  // ---- M8: export / import (the player picks the file; nothing leaves their machine) ----------
  /** → { ok, filename, text, msg } */
  exportSlot(slot) {
    const res = this.read(slot);
    if (!res) return { ok: false, msg: 'That slot has no readable save.' };
    const raw = this.get(this.key(slot));
    const envelope = JSON.parse(raw);
    const meta = envelope.meta || {};
    const safe = (s) => String(s || '').replace(/[^A-Za-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 24);
    const day = new Date(envelope.savedAt || Date.now()).toISOString().slice(0, 10);
    const filename = `thistledown-hollow-${[safe(meta.name), safe(meta.farm)].filter(Boolean).join('-') || `slot${slot}`}-${day}.json`;
    const text = JSON.stringify({ format: EXPORT_FORMAT, exportedAt: Date.now(), envelope }, null, 0);
    return { ok: true, filename, text, msg: null };
  }

  /**
   * M9: an export-format file for a state that is NOT written to any slot (the crash screen's emergency copy).
   * Importing it through the save slots checks it like any other export. → { ok, filename, text, msg }
   */
  exportState(state, meta = {}) {
    try {
      const stateJson = JSON.stringify(state);
      const envelope = { version: SAVE_VERSION, savedAt: Date.now(), meta: { ...meta, rescue: true }, checksum: checksum(stateJson), state: JSON.parse(stateJson) };
      const day = new Date(envelope.savedAt).toISOString().slice(0, 10);
      const text = JSON.stringify({ format: EXPORT_FORMAT, exportedAt: Date.now(), envelope });
      return { ok: true, filename: `thistledown-hollow-emergency-copy-${day}.json`, text, msg: null };
    } catch (e) {
      return { ok: false, filename: null, text: null, msg: `Could not copy the game: ${e?.message || e}` };
    }
  }

  /** Check an exported file (or a bare save envelope) and store it in `slot`. → { ok, msg } */
  importSlot(slot, text) {
    let data;
    try {
      data = JSON.parse(String(text));
    } catch {
      return { ok: false, msg: 'That file is not a Thistledown Hollow save.' };
    }
    const envelope = data?.format === EXPORT_FORMAT ? data.envelope : data;
    if (!envelope || typeof envelope !== 'object' || !('state' in envelope)) return { ok: false, msg: 'That file is not a Thistledown Hollow save.' };
    if (typeof envelope.version === 'number' && envelope.version > SAVE_VERSION) return { ok: false, msg: 'That save is from a newer version of the game.' };
    if (!this.parse(envelope)) return { ok: false, msg: 'That save is damaged (its checksum does not match).' };
    const r = this.commit(slot, JSON.stringify(envelope));
    return r.ok ? { ok: true, msg: `Save imported into slot ${slot}.` } : r;
  }
}

/** In-memory storage with the localStorage interface (tests, or when localStorage is blocked). */
export class MemoryStorage {
  constructor() {
    this.map = new Map();
  }
  getItem(k) {
    return this.map.has(k) ? this.map.get(k) : null;
  }
  setItem(k, v) {
    this.map.set(k, String(v));
  }
  removeItem(k) {
    this.map.delete(k);
  }
}
