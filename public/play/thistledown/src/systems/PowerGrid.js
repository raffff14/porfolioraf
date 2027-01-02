// Farm electricity: solar yield, hybrid-inverter dispatch, LiFePO4 batteries, grid import/export and
// net metering. Pure logic (no DOM), stepped once per game minute. See docs/T1_ENERGY_CONTRACTS.md.
import {
  DEVICES, TARIFF, MODES, HOUSE_LOAD, DAYLIGHT, MIDDAY_TEMP, WEATHER_IRRADIANCE, SYSTEM_LOSSES,
} from '../data/energy.js';

const PV = DEVICES.solar_panel;
const BAT = DEVICES.battery_bank;
const INV = DEVICES.hybrid_inverter;
const PANEL_TILT = 30; // degrees, facing the midday sun
const HISTORY_DAYS = 28;
const EPS = 1e-9;

const rad = (d) => (d * Math.PI) / 180;
const dayMinute = (m) => ((m % 1440) + 1440) % 1440;

/** Sun elevation in degrees (≤ 0 at night). A symmetric arc between sunrise and sunset. */
export function sunElevation(minutes, seasonKey) {
  const d = DAYLIGHT[seasonKey] || DAYLIGHT.spring;
  const m = dayMinute(minutes);
  if (m <= d.rise || m >= d.set) return -6;
  const t = (m - d.rise) / (d.set - d.rise);
  return d.peak * Math.sin(Math.PI * t);
}

/**
 * Plane-of-array irradiance as a fraction of 1000 W/m².
 * Clear sky: Meinel air-mass model for direct beam on a 30°-tilted panel plus ~12% diffuse; then weather.
 */
export function solarFactor(minutes, seasonKey, weatherKey = 'sunny') {
  const e = sunElevation(minutes, seasonKey);
  if (e <= 0) return 0;
  const airMass = 1 / Math.sin(rad(Math.max(e, 1)));
  const dni = 1.353 * Math.pow(0.7, Math.pow(airMass, 0.678)); // kW/m²
  // Tilt helps at low sun; the sun's sweep from east to west turns it away from a south-facing panel
  const d = DAYLIGHT[seasonKey] || DAYLIGHT.spring;
  const dayT = (dayMinute(minutes) - d.rise) / (d.set - d.rise);
  const sweep = 0.3 + 0.7 * Math.cos(Math.PI * (dayT - 0.5));
  const incidence = Math.max(0, Math.min(1, Math.sin(rad(e + PANEL_TILT)) * sweep));
  const poa = 0.9 * (dni * incidence + 0.12 * dni); // 0.9: typical haze/aerosol on a "clear" day
  const w = WEATHER_IRRADIANCE[weatherKey] ?? 1;
  return Math.max(0, Math.min(1, poa * w));
}

/** DC output of panels rated `ratedKW` in total, after system losses and the cell-temperature derate. */
export function pvOutputKW(ratedKW, factor, minutes, seasonKey) {
  if (factor <= 0 || ratedKW <= 0) return 0;
  const m = dayMinute(minutes);
  const ambient = (MIDDAY_TEMP[seasonKey] ?? 15) - 6 + 6 * Math.sin(Math.PI * Math.min(1, Math.max(0, (m - 360) / 720)));
  const cell = ambient + 25 * factor; // hot cells under strong sun
  const derate = 1 + PV.tempCoeff * Math.max(0, cell - 25);
  return ratedKW * factor * (1 - SYSTEM_LOSSES) * derate;
}

/** Farmhouse demand, kW, linearly interpolated between hourly values. */
export function houseLoadKW(minutes) {
  const m = dayMinute(minutes);
  const h = Math.floor(m / 60);
  const f = (m % 60) / 60;
  return HOUSE_LOAD[h] * (1 - f) + HOUSE_LOAD[(h + 1) % 24] * f;
}

/** Are night-scheduled lamps meant to be on at this minute? (dusk to dawn, with 20 minutes' margin) */
export function lampsScheduled(minutes, seasonKey) {
  const d = DAYLIGHT[seasonKey] || DAYLIGHT.spring;
  const m = dayMinute(minutes);
  return m < d.rise + 20 || m > d.set - 20;
}

const emptyTotals = () => ({ pv: 0, load: 0, charge: 0, discharge: 0, import: 0, export: 0, unmet: 0, clipped: 0 });
const num = (v, d = 0) => (Number.isFinite(v) ? v : d);

export class PowerGrid {
  constructor(state = {}) {
    this.mode = MODES[state.mode] ? state.mode : 'self_use';
    this.reserve = Math.max(0, Math.min(1, num(state.reserve, 0.3)));
    this.batteries = {};
    for (const [id, b] of Object.entries(state.batteries || {})) {
      this.batteries[id] = { soc: Math.max(0, Math.min(BAT.capacityKWh, num(b?.soc))), cycles: Math.max(0, num(b?.cycles)) };
    }
    this.today = { ...emptyTotals(), ...pick(state.today) };
    this.history = Array.isArray(state.history) ? state.history.slice(-HISTORY_DAYS).map((d) => ({ ...emptyTotals(), ...d })) : [];
    this.season = { import: num(state.season?.import), export: num(state.season?.export) };
    this.account = { paid: num(state.account?.paid), earned: num(state.account?.earned) };
    this.last = { pv: 0, load: 0, battery: 0, grid: 0, unmet: 0, clipped: 0, soc: 0, capacityKWh: 0, lampsOn: false, factor: 0 };
  }

  /** Make sure every battery id in the setup has a state entry (new batteries start at minimum charge). */
  syncBatteries(ids) {
    for (const id of ids) if (!this.batteries[id]) this.batteries[id] = { soc: BAT.capacityKWh * BAT.minSoc, cycles: 0 };
  }

  removeBattery(id) {
    delete this.batteries[id];
  }

  /**
   * Advance `count` game minutes. env: { minutes (clock at the start), seasonKey, weatherKey, setup }
   * setup: { panels, inverters, batteryIds, meter, monitors, lamps, wired }
   */
  step(count, env) {
    const s = env.setup;
    const ids = (s.batteryIds || []).filter(Boolean);
    this.syncBatteries(ids);
    const nB = s.inverters > 0 ? ids.length : 0; // batteries need an inverter
    const cap = nB * BAT.capacityKWh;
    const minKWh = cap * BAT.minSoc * (env.minSocMult ?? 1); // T7 cell balancer
    const floorKWh = this.mode === 'backup' ? Math.max(minKWh, cap * this.reserve) : minKWh;
    const dt = 1 / 60;
    let soc = ids.slice(0, nB).reduce((a, id) => a + this.batteries[id].soc, 0);
    const acMax = s.inverters * INV.acKW;
    const pvCap = s.inverters * INV.pvMaxKW;
    let last = null;

    for (let i = 0; i < count; i++) {
      const t = env.minutes + i;
      const factor = solarFactor(t, env.seasonKey, env.weatherKey);
      const pvDC = s.inverters > 0 ? pvOutputKW(s.panels * PV.ratedKW, factor, t, env.seasonKey) * (env.solarMult ?? 1) : 0; // T7: research + panel dust
      const pvIn = Math.min(pvDC, pvCap);
      let clipped = pvDC - pvIn;
      const pvAC = pvIn * INV.eff;

      const lampMode = env.lampMode || 'auto';
      const lampsWanted = s.lamps > 0 && (lampMode === 'on' || (lampMode === 'auto' && lampsScheduled(t, env.seasonKey)));
      const lampKW = lampsWanted ? s.lamps * DEVICES.electric_lamp.loadKW : 0;
      const house = s.wired ? houseLoadKW(t) : 0;
      const fixed = s.inverters * INV.idleKW * (env.invIdleMult ?? 1) + s.monitors * DEVICES.energy_monitor.loadKW + (s.extraKW || 0) + (env.pumpKW || 0) + (env.robotKW || 0);
      let load = house + lampKW + fixed;

      const toLoad = Math.min(pvAC, load, acMax);
      let surplus = pvAC - toLoad;
      let deficit = load - toLoad;
      let charge = 0;
      let exp = 0;
      const room = nB ? Math.max(0, (cap - soc) / (BAT.chargeEff * dt)) : 0;
      const chargeTo = () => {
        const c = Math.min(surplus, nB * BAT.maxChargeKW, room);
        charge += c;
        surplus -= c;
      };
      const exportTo = () => {
        if (!s.meter) return;
        const e = Math.min(surplus, Math.max(0, acMax - toLoad));
        exp += e;
        surplus -= e;
      };
      if (this.mode === 'export_first') {
        exportTo();
        chargeTo();
      } else {
        chargeTo();
        exportTo();
      }
      clipped += surplus / INV.eff; // curtailed: nowhere to send it
      const pvUsed = pvAC - surplus;

      let discharge = 0;
      if (deficit > EPS && nB) {
        const avail = Math.max(0, ((soc - floorKWh) * BAT.dischargeEff) / dt);
        discharge = Math.min(deficit, nB * BAT.maxDischargeKW, avail, Math.max(0, acMax - toLoad));
        deficit -= discharge;
      }
      let imp = 0;
      let unmet = 0;
      let lampsOn = lampsWanted;
      if (deficit > EPS) {
        if (s.meter) imp = deficit;
        else {
          // Off-grid shortfall: lamps are shed first
          if (lampKW > 0) {
            const shed = Math.min(deficit, lampKW);
            deficit -= shed;
            load -= shed;
            lampsOn = false;
          }
          unmet = Math.max(0, deficit);
        }
      }
      if (!s.wired && !s.meter && s.inverters === 0) lampsOn = false;

      soc += charge * BAT.chargeEff * dt - (discharge / BAT.dischargeEff) * dt;
      soc = Math.max(0, Math.min(cap, soc));

      const T = this.today;
      T.pv += pvUsed * dt;
      T.load += load * dt;
      T.charge += charge * dt;
      T.discharge += discharge * dt;
      T.import += imp * dt;
      T.export += exp * dt;
      T.unmet += unmet * dt;
      T.clipped += clipped * dt;
      this.season.import += imp * dt;
      this.season.export += exp * dt;
      if (cap > 0) {
        const cyc = ((discharge / BAT.dischargeEff) * dt) / cap;
        for (const id of ids.slice(0, nB)) this.batteries[id].cycles += cyc;
      }
      last = { pv: pvUsed, available: pvAC, load, battery: charge - discharge, grid: imp - exp, unmet, clipped, lampsOn, factor };
    }

    // Spread the fleet's charge evenly (batteries on one bus balance each other)
    if (nB) for (const id of ids.slice(0, nB)) this.batteries[id].soc = soc / nB;
    if (last) this.last = { ...last, soc: cap ? soc / cap : 0, capacityKWh: cap, storedKWh: soc };
    else this.last = { ...this.last, soc: cap ? soc / cap : 0, capacityKWh: cap, storedKWh: soc };
    return this.last;
  }

  /** Close the day into history. The grid connection fee is charged when connected. */
  settleDay(dateLabel, { meter = false } = {}) {
    const fee = meter ? TARIFF.dailyFee : 0;
    const day = { date: dateLabel, ...round3(this.today), fee };
    this.history.push(day);
    if (this.history.length > HISTORY_DAYS) this.history.splice(0, this.history.length - HISTORY_DAYS);
    this.account.paid += fee;
    this.today = emptyTotals();
    return { day, fee };
  }

  /** End of a net-metering period: pay for net import, or get paid the surplus rate for net export. */
  settleSeason() {
    const netKWh = this.season.import - this.season.export;
    const bill = netKWh > 0 ? Math.round(netKWh * TARIFF.importPrice) : 0;
    const payout = netKWh < 0 ? Math.round(-netKWh * TARIFF.surplusRate) : 0;
    this.account.paid += bill;
    this.account.earned += payout;
    const res = { netKWh, imported: this.season.import, exported: this.season.export, bill, payout };
    this.season = { import: 0, export: 0 };
    return res;
  }

  /** What this season would cost/pay if it ended now (for the dashboard). */
  projectedSeason() {
    const netKWh = this.season.import - this.season.export;
    return { netKWh, bill: netKWh > 0 ? Math.round(netKWh * TARIFF.importPrice) : 0, payout: netKWh < 0 ? Math.round(-netKWh * TARIFF.surplusRate) : 0 };
  }

  serialize() {
    return {
      mode: this.mode,
      reserve: this.reserve,
      batteries: this.batteries,
      today: round3(this.today),
      history: this.history,
      season: this.season,
      account: this.account,
    };
  }

  static from(obj) {
    return new PowerGrid(obj || {});
  }
}

function pick(t) {
  const out = {};
  if (!t) return out;
  for (const k of Object.keys(emptyTotals())) out[k] = num(t[k]);
  return out;
}

function round3(t) {
  const out = {};
  for (const [k, v] of Object.entries(t)) out[k] = typeof v === 'number' ? Math.round(v * 1000) / 1000 : v;
  return out;
}
