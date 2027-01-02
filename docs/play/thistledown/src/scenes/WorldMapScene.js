// World map overlay: every discovered outdoor area drawn at its world position, with a "you are here" marker.
import { drawPanel } from '../ui/frame.js';
import { minimapCanvas, drawMarker } from '../ui/Minimap.js';
import { drawText, drawOutlinedText, measure } from '../gfx/font.js';
import { P } from '../gfx/palette.js';

/**
 * Area names, centred at the top of each area. Neighbours side by side (Hollow Green and Wendmouth Strand, the farm
 * and the village) would print their names over each other, so a name that would touch one already placed (top
 * areas first) steps down a line, staying inside its own area.
 */
export function labelLayout(maps, ox, oy, minX, minY, scale) {
  const LINE = 10;
  const placed = [];
  const order = [...maps].sort((a, b) => a.worldPos.y - b.worldPos.y || a.worldPos.x - b.worldPos.x);
  for (const m of order) {
    const x = Math.round(ox + (m.worldPos.x - minX + m.w / 2) * scale);
    const top = Math.round(oy + (m.worldPos.y - minY) * scale + 4);
    const half = measure(m.name) / 2 + 2;
    const bottom = oy + (m.worldPos.y - minY + m.h) * scale - LINE;
    let y = top;
    const hits = (yy) => placed.some((p) => x - half < p.x + p.half && p.x - p.half < x + half && yy < p.y + LINE && p.y < yy + LINE);
    for (let k = 0; k < 4 && hits(y) && y + LINE <= bottom; k++) y += LINE;
    placed.push({ text: m.name, x, y, half });
  }
  return placed;
}

export class WorldMapScene {
  constructor(game, world) {
    this.game = game;
    this.world = world;
    this.opaque = false;
  }

  update(dt, { blocked } = {}) {
    if (blocked) return;
    const input = this.game.input;
    if (input.pressed('map') || input.pressed('cancel') || input.pressed('pause') || input.confirmPressed() || input.mouse.clicked) {
      this.game.pop(this);
    }
  }

  /** Outdoor map + tile position that represents where the player is. */
  locate() {
    const w = this.world;
    let map = w.map;
    let tx = w.player.x / 16;
    let ty = w.player.y / 16;
    let guard = 0;
    while (map && map.indoor && map.parent && guard++ < 4) {
      const parent = w.getMap(map.parent);
      const door = parent?.spawn(`door_${map.id}`);
      if (!parent) break;
      tx = door ? door.x + 0.5 : parent.w / 2;
      ty = door ? door.y : parent.h / 2;
      map = parent;
    }
    return { map, tx, ty };
  }

  render(ctx) {
    const g = this.game;
    const W = g.width;
    const H = g.height;
    ctx.fillStyle = 'rgba(14,10,20,0.78)';
    ctx.fillRect(0, 0, W, H);

    const pw = W - 16;
    const ph = H - 16;
    drawPanel(ctx, 8, 8, pw, ph, 'wood');
    drawText(ctx, 'World Map', W / 2, 16, { color: P.frame, align: 'center', scale: 2 });

    const here = this.locate();
    const maps = [...this.world.discovered]
      .map((id) => {
        try {
          return this.world.getMap(id);
        } catch {
          return null;
        }
      })
      .filter((m) => m && !m.indoor && m.worldPos);
    if (here.map && !here.map.indoor && here.map.worldPos && !maps.includes(here.map)) maps.push(here.map);

    const ax = 20;
    const ay = 38;
    const aw = W - 40;
    const ah = H - 76;
    // parchment "sea" behind the land
    ctx.fillStyle = '#d9c39a';
    ctx.fillRect(ax, ay, aw, ah);
    ctx.fillStyle = '#cdb489';
    for (let y = ay; y < ay + ah; y += 4) for (let x = ax + ((y >> 2) % 2) * 2; x < ax + aw; x += 4) ctx.fillRect(x, y, 1, 1);

    if (!maps.length) {
      drawText(ctx, 'Nothing explored yet.', W / 2, ay + ah / 2, { color: P.textSoft, align: 'center' });
    } else {
      let minX = Infinity;
      let minY = Infinity;
      let maxX = -Infinity;
      let maxY = -Infinity;
      for (const m of maps) {
        minX = Math.min(minX, m.worldPos.x);
        minY = Math.min(minY, m.worldPos.y);
        maxX = Math.max(maxX, m.worldPos.x + m.w);
        maxY = Math.max(maxY, m.worldPos.y + m.h);
      }
      const bw = maxX - minX;
      const bh = maxY - minY;
      let scale = Math.min((aw - 8) / bw, (ah - 8) / bh);
      if (scale >= 1) scale = Math.floor(scale);
      const ox = Math.round(ax + (aw - bw * scale) / 2);
      const oy = Math.round(ay + (ah - bh * scale) / 2);
      ctx.imageSmoothingEnabled = false;
      for (const m of maps) {
        const x = Math.round(ox + (m.worldPos.x - minX) * scale);
        const y = Math.round(oy + (m.worldPos.y - minY) * scale);
        const w = Math.round(m.w * scale);
        const h = Math.round(m.h * scale);
        ctx.fillStyle = P.frameDark;
        ctx.fillRect(x - 1, y - 1, w + 2, h + 2);
        ctx.drawImage(minimapCanvas(m), 0, 0, m.w, m.h, x, y, w, h);
      }
      for (const l of labelLayout(maps, ox, oy, minX, minY, scale)) drawOutlinedText(ctx, l.text, l.x, l.y, { color: P.parchment, align: 'center', outline: P.outline });
      if (here.map?.worldPos) {
        const mx = ox + (here.map.worldPos.x - minX + here.tx) * scale;
        const my = oy + (here.map.worldPos.y - minY + here.ty) * scale;
        drawMarker(ctx, mx, my, g.time);
      }
    }

    const location = this.world.map?.name || '';
    const label = `You are in: ${location}`;
    drawText(ctx, label, 20, H - 30, { color: P.text });
    const hint = '[M] close';
    drawText(ctx, hint, W - 20 - measure(hint), H - 30, { color: P.textSoft });
  }
}
