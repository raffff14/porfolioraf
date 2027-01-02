// Phase 2: the Brightline pocket phone, in the cozy wood-and-parchment panel style (director: no flat modern UI).
// Apps: Weather (today, tomorrow, and the weather satellite's forecast when one is up), Contacts (ring a shop and
// Ambrose brings the order with the morning post, one delivery fee per parcel), Messages (texts from friends),
// Tools (cordless battery levels) and Farm Link (the T6 handheld's screens, when the relay satellite is up).
// The same screen serves the laptop desk ({ mode: 'laptop' }) and the Co-op kiosk's payphone ({ mode: 'payphone' }:
// contacts only). World rules: src/world/modernWorld.js.
import { drawPanel } from '../ui/frame.js';
import { drawText, wrap, fitText, LINE_HEIGHT } from '../gfx/font.js';
import { P } from '../gfx/palette.js';
import { navSounds, uiSound } from '../ui/sounds.js';
import { pointInRect } from '../core/util.js';
import { drawHintBar } from '../ui/Tooltip.js';
import { drawWeatherIcon } from '../ui/HUD.js';
import { drawItemIcon } from '../gfx/icons.js';
import { drawBatteryPip } from '../gfx/modernIcons.js';
import { ShopScene } from './ShopScene.js';
import { ITEMS } from '../data/items.js';
import { MODERN_TOOLS } from '../data/modern.js';

const PW = 236;
const PH = 186;
const ROW = 18;
const APP_COLORS = { weather: '#f0c24a', contacts: '#7cc46a', messages: '#e0846a', tools: '#e08a44', link: '#8fb7e0' };

/** Order by phone: the shop list, but paid now and delivered by Ambrose tomorrow morning. */
export class PhoneOrderScene extends ShopScene {
  constructor(game, world, contact) {
    super(game, world, contact.shop);
    this.contact = contact;
    const fee = world.deliveryFeeToday();
    this.shop = { name: `Ringing ${contact.name}`, greeting: `Ambrose brings it tomorrow morning.${fee ? ` Delivery ${fee}g.` : ' Delivery paid today.'}`, stock: [] };
    this.stock = world.phoneStock(contact.id);
  }

  purchase() {
    const e = this.entry;
    if (!e) return;
    const r = this.world.phoneOrder(this.contact.id, e.item, Math.max(1, this.qty));
    if (r.ok) {
      this.flash = 0.6;
      this.shop.greeting = 'Ambrose brings it tomorrow morning. Delivery paid today.';
      uiSound(this.game, 'coin');
    } else uiSound(this.game, 'ui_error');
    this.game.toast(r.msg, 2.8);
  }
}

export class PhoneScene {
  /** opts: { mode: 'phone' | 'laptop' | 'payphone', onFarmLink: () => void } */
  constructor(game, world, { mode = 'phone', onFarmLink = null } = {}) {
    this.game = game;
    this.world = world;
    this.mode = mode;
    this.onFarmLink = onFarmLink;
    this.opaque = false;
    this.view = mode === 'payphone' ? 'contacts' : 'home';
    this.index = 0;
    this.scroll = 0;
    this.rects = [];
    this.t = 0;
    uiSound(game, 'ui_open');
  }

  get title() {
    return { phone: 'Brightline Pocket', laptop: 'Laptop', payphone: 'Co-op Payphone' }[this.mode] || 'Phone';
  }

  apps() {
    const w = this.world;
    const unread = w.unreadTexts?.() || 0;
    const out = [
      { id: 'weather', label: 'Weather' },
      { id: 'contacts', label: 'Contacts', note: w.pendingOrders().length ? `${w.pendingOrders().length} on the way` : '' },
      { id: 'messages', label: 'Messages', note: unread ? `${unread} new` : '' },
      { id: 'tools', label: 'Tool batteries' },
    ];
    if (this.mode !== 'laptop' || w.hasLink?.()) out.push({ id: 'link', label: 'Farm Link', note: w.hasLink?.() ? 'connected' : 'no signal' });
    return out;
  }

  /** The rows the current view can select (home: apps; contacts: contacts). */
  items() {
    if (this.view === 'home') return this.apps();
    if (this.view === 'contacts') return this.world.phoneContacts();
    return [];
  }

  open(id) {
    const w = this.world;
    if (id === 'link') {
      if (this.onFarmLink) this.onFarmLink();
      else this.game.toast(w.hasLink?.() ? 'Open the Farm Link from your phone.' : 'No signal. It needs a Relay CubeSat in orbit.', 2.6);
      return;
    }
    this.view = id;
    this.index = 0;
    this.scroll = 0;
    if (id === 'messages') w.markTextsRead?.();
    uiSound(this.game, 'ui_select');
  }

  back() {
    if (this.view === 'home' || this.mode === 'payphone') {
      uiSound(this.game, 'ui_close');
      this.game.pop(this);
      return;
    }
    uiSound(this.game, 'ui_back');
    this.view = 'home';
    this.index = 0;
    this.scroll = 0;
  }

  choose(i) {
    const list = this.items();
    const it = list[i];
    if (!it) return;
    if (this.view === 'home') this.open(it.id);
    else if (this.view === 'contacts') {
      if (!it.stock) {
        this.game.toast(`${it.who} has nothing to deliver this season.`, 2.4);
        return;
      }
      uiSound(this.game, 'ui_select');
      this.game.push(new PhoneOrderScene(this.game, this.world, it));
    }
  }

  update(dt, { blocked } = {}) {
    this.t += dt;
    if (blocked) return;
    const input = this.game.input;
    navSounds(this.game, { select: false, back: false });
    if (input.pressed('cancel') || input.pressed('pause')) return this.back();
    const list = this.items();
    const m = input.mouse;
    if (list.length) {
      if (input.nav('up')) this.index = (this.index - 1 + list.length) % list.length;
      if (input.nav('down')) this.index = (this.index + 1) % list.length;
      for (const r of this.rects) if (pointInRect(m.x, m.y, r) && (m.moved || m.clicked)) this.index = r.i;
      if (input.confirmPressed() || (m.clicked && this.rects.some((r) => r.i === this.index && pointInRect(m.x, m.y, r)))) this.choose(this.index);
    } else {
      if (input.nav('up') || m.wheel < 0) this.scroll = Math.max(0, this.scroll - 1);
      if (input.nav('down') || m.wheel > 0) this.scroll += 1;
      if (input.confirmPressed()) this.back();
    }
  }

  render(ctx) {
    const g = this.game;
    ctx.fillStyle = 'rgba(18,12,24,0.45)';
    ctx.fillRect(0, 0, g.width, g.height);
    const x = Math.round((g.width - PW) / 2);
    const y = Math.max(4, Math.round((g.height - PH) / 2) - 8);
    drawPanel(ctx, x, y, PW, PH, 'wood');
    // the phone's top bar: name, clock, signal dots
    const w = this.world;
    ctx.fillStyle = P.frame;
    ctx.fillRect(x + 6, y + 6, PW - 12, 14);
    const head = this.view === 'home' ? this.title : { weather: 'Weather', contacts: 'Contacts', messages: 'Messages', tools: 'Tool batteries' }[this.view] || this.title;
    drawText(ctx, head, x + 11, y + 9, { color: P.parchment });
    drawText(ctx, w.clock?.timeLabel?.() || '', x + PW - 26, y + 9, { color: P.parchment, align: 'right' });
    const bars = w.hasLink?.() ? 4 : w.map && !w.map.indoor && !w.map.mine ? 3 : 2;
    for (let i = 0; i < 4; i++) {
      ctx.fillStyle = i < bars ? P.parchment : 'rgba(246,236,212,0.3)';
      ctx.fillRect(x + PW - 21 + i * 3, y + 15 - i * 2, 2, 2 + i * 2);
    }
    const bx = x + 10;
    const by = y + 26;
    const bw = PW - 20;
    const bh = PH - 36;
    this.rects = [];
    if (this.view === 'home') this.renderHome(ctx, bx, by, bw, bh);
    else if (this.view === 'contacts') this.renderContacts(ctx, bx, by, bw, bh);
    else if (this.view === 'weather') this.renderWeather(ctx, bx, by, bw, bh);
    else if (this.view === 'messages') this.renderMessages(ctx, bx, by, bw, bh);
    else if (this.view === 'tools') this.renderTools(ctx, bx, by, bw, bh);
    if (g.top === this) {
      const list = this.items().length;
      drawHintBar(ctx, g, list ? [[['up', 'down'], 'Choose'], ['interact', 'Open'], ['cancel', this.view === 'home' || this.mode === 'payphone' ? 'Put away' : 'Back']] : [[['up', 'down'], 'Scroll'], ['cancel', 'Back']]);
    }
  }

  /** A selectable row with a coloured app badge. */
  row(ctx, i, rx, ry, rw, label, note, color) {
    const r = { x: rx, y: ry, w: rw, h: ROW - 1, i };
    this.rects.push(r);
    drawPanel(ctx, r.x, r.y, r.w, r.h, i === this.index ? 'select' : 'slot');
    ctx.fillStyle = P.outline;
    ctx.fillRect(r.x + 3, r.y + 3, 11, 11);
    ctx.fillStyle = color;
    ctx.fillRect(r.x + 4, r.y + 4, 9, 9);
    ctx.fillStyle = 'rgba(255,255,255,0.45)';
    ctx.fillRect(r.x + 4, r.y + 4, 9, 2);
    drawText(ctx, label, r.x + 19, r.y + 5, { color: P.text });
    if (note) drawText(ctx, note, r.x + r.w - 5, r.y + 5, { color: P.textSoft, align: 'right' });
  }

  renderHome(ctx, x, y, w) {
    this.apps().forEach((a, i) => this.row(ctx, i, x, y + i * ROW, w, a.label, a.note, APP_COLORS[a.id]));
    const left = this.world.money;
    drawText(ctx, `Wallet ${Math.floor(left || 0)}g`, x + 2, y + 5 * ROW + 6, { color: P.goldDark });
  }

  renderContacts(ctx, x, y, w, h) {
    const list = this.world.phoneContacts();
    list.forEach((c, i) => this.row(ctx, i, x, y + i * ROW, w, c.name, c.who, APP_COLORS.contacts));
    let cy = y + list.length * ROW + 4;
    const sel = list[this.index];
    if (sel) {
      for (const l of wrap(sel.hello, w - 4).slice(0, 2)) {
        drawText(ctx, l, x + 2, cy, { color: P.textSoft });
        cy += LINE_HEIGHT;
      }
    }
    const fee = this.world.deliveryFeeToday();
    drawText(ctx, fee ? `Delivery: ${fee}g a parcel, paid with the first order of the day.` : "Today's delivery is paid. Order away.", x + 2, cy + 2, { color: P.textSoft });
    cy += LINE_HEIGHT + 6;
    const pend = this.world.pendingOrders();
    if (pend.length) {
      drawText(ctx, 'On the way:', x + 2, cy, { color: P.text });
      cy += LINE_HEIGHT;
      const line = pend.map((o) => `${o.qty} ${o.name}`).join(', ');
      for (const l of wrap(line, w - 4)) {
        if (cy > y + h - LINE_HEIGHT) break;
        drawText(ctx, l, x + 2, cy, { color: P.textSoft });
        cy += LINE_HEIGHT;
      }
    }
  }

  renderWeather(ctx, x, y, w) {
    const wx = this.world.phoneWeather();
    const line = (icon, label, name, ly) => {
      drawPanel(ctx, x, ly, w, ROW - 1, 'slot');
      drawWeatherIcon(ctx, icon, x + 4, ly + 3);
      drawText(ctx, label, x + 22, ly + 5, { color: P.text });
      drawText(ctx, name, x + w - 5, ly + 5, { color: P.textSoft, align: 'right' });
    };
    line(wx.today.key, 'Today', wx.today.name, y);
    line(wx.tomorrow.key, 'Tomorrow', wx.tomorrow.name, y + ROW);
    let ly = y + ROW * 2 + 4;
    if (wx.forecast?.length) {
      drawText(ctx, 'Weather satellite forecast:', x + 2, ly, { color: P.text });
      ly += LINE_HEIGHT + 2;
      for (const d of wx.forecast.slice(1, 5)) {
        line(d.key, d.label, d.name, ly);
        ly += ROW;
      }
    } else {
      for (const l of wrap('The valley radio only knows today and tomorrow. A weather satellite would see further.', w - 4)) {
        drawText(ctx, l, x + 2, ly, { color: P.textSoft });
        ly += LINE_HEIGHT;
      }
    }
  }

  renderMessages(ctx, x, y, w, h) {
    const msgs = this.world.phoneInbox();
    if (!msgs.length) {
      for (const [i, l] of wrap('No messages yet. Good friends (6 hearts) text now and then.', w - 4).entries()) drawText(ctx, l, x + 2, y + 2 + i * LINE_HEIGHT, { color: P.textSoft });
      return;
    }
    const blocks = msgs.map((m) => ({ m, lines: wrap(m.text, w - 14) }));
    this.scroll = Math.max(0, Math.min(this.scroll, blocks.length - 1));
    let cy = y;
    for (const b of blocks.slice(this.scroll)) {
      const bhh = b.lines.length * LINE_HEIGHT + 16;
      if (cy + bhh > y + h) break;
      drawPanel(ctx, x, cy, w, bhh - 2, 'paper');
      drawText(ctx, b.m.name, x + 6, cy + 4, { color: P.goldDark });
      drawText(ctx, this.world.dayLabel?.(b.m.day) || '', x + w - 6, cy + 4, { color: P.textSoft, align: 'right' });
      b.lines.forEach((l, i) => drawText(ctx, l, x + 6, cy + 4 + LINE_HEIGHT + i * LINE_HEIGHT, { color: P.text }));
      cy += bhh;
    }
  }

  renderTools(ctx, x, y, w) {
    const ids = this.world.ownedModernTools?.() || [];
    if (!ids.length) {
      for (const [i, l] of wrap('No cordless tools yet. Sparrowcell sells them at the Ironroot Smithy, once Marta has made you a gold tool.', w - 4).entries()) drawText(ctx, l, x + 2, y + 2 + i * LINE_HEIGHT, { color: P.textSoft });
      return;
    }
    let cy = y;
    for (const id of ids) {
      drawPanel(ctx, x, cy, w, ROW + 1, 'slot');
      drawItemIcon(ctx, id, x + 2, cy + 2, {});
      drawBatteryPip(ctx, x + 1, cy + 1, ROW, this.world.batteryFrac(id));
      drawText(ctx, fitText(ITEMS[id].name, w - 70), x + 22, cy + 6, { color: P.text });
      drawText(ctx, `${this.world.toolCharge(id)}/${MODERN_TOOLS[id].cells}`, x + w - 5, cy + 6, { color: P.textSoft, align: 'right' });
      cy += ROW + 2;
    }
    const n = this.world.modernState?.().lastNight;
    if (n) {
      const src = n.farmKWh > 0 && n.mainsKWh > 0.001 ? `farm power and the house mains (${n.fee}g)` : n.farmKWh > 0 ? 'farm power' : `the house mains (${n.fee}g)`;
      for (const l of wrap(`Last charge: ${n.kwh.toFixed(2)} kWh from ${src}.`, w - 4)) {
        drawText(ctx, l, x + 2, cy + 2, { color: P.textSoft });
        cy += LINE_HEIGHT;
      }
    }
  }
}
