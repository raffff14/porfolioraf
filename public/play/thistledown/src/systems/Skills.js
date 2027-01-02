// M5 skills: XP per skill, levels, perks and recipe unlocks. Pure logic.
import { SKILLS, XP_TABLE, MAX_LEVEL, SKILL_RECIPES, levelFor, skillMods } from '../data/skills.js';

export class Skills {
  constructor() {
    this.xp = Object.fromEntries(Object.keys(SKILLS).map((k) => [k, 0]));
  }

  level(skill) {
    return levelFor(this.xp[skill] || 0);
  }

  levels() {
    return Object.fromEntries(Object.keys(SKILLS).map((k) => [k, this.level(k)]));
  }

  mods() {
    return skillMods(this.levels());
  }

  /** Add XP. Returns the levels newly reached (with any recipes they teach). */
  add(skill, n) {
    if (!SKILLS[skill] || !(n > 0)) return [];
    const before = this.level(skill);
    this.xp[skill] = Math.min(XP_TABLE[MAX_LEVEL - 1], (this.xp[skill] || 0) + Math.round(n));
    const after = this.level(skill);
    const out = [];
    for (let lv = before + 1; lv <= after; lv++) out.push({ skill, level: lv, recipes: SKILL_RECIPES[skill]?.[lv] || [] });
    return out;
  }

  /** Every recipe taught by levels already reached. */
  recipes() {
    const out = [];
    for (const [skill, byLevel] of Object.entries(SKILL_RECIPES)) {
      for (const [lv, ids] of Object.entries(byLevel)) if (this.level(skill) >= +lv) out.push(...ids);
    }
    return out;
  }

  list() {
    return Object.entries(SKILLS).map(([id, s]) => {
      const level = this.level(id);
      return {
        id, name: s.name, level, xp: this.xp[id], nextXp: level >= MAX_LEVEL ? null : XP_TABLE[level],
        prevXp: level ? XP_TABLE[level - 1] : 0, perLevel: s.perLevel,
        perks: Object.entries(s.perks).map(([lv, text]) => ({ level: +lv, text, got: level >= +lv })),
      };
    });
  }

  serialize() {
    return { ...this.xp };
  }

  static from(data) {
    const s = new Skills();
    if (data && typeof data === 'object') for (const k of Object.keys(s.xp)) s.xp[k] = Math.max(0, +data[k] || 0);
    return s;
  }
}
