import { asset } from '../asset';
import { NIGHT_LIGHT, WALLS } from './map';
import { hens, MAP, places, START, villagers, type Place, type Point, type Villager } from './places';

export type Target = { kind: 'place'; place: Place } | { kind: 'villager'; villager: Villager };

const { tile: T, columns: COLS, rows: ROWS, width: W, height: H } = MAP;
const FACING = { down: 0, left: 1, right: 2, up: 3 };
const WATER = { x: 943, width: 145, frames: 4 };
const CHIMNEYS: Point[] = [[705, 152], [833, 168], [705, 568]];
const SPEED = { overview: 560, play: 118, hurry: 300, villager: 34, hen: 92 };
const REACH = 30;
const SPARKS = ['#ffd277', '#ff8a7a', '#8fd0ff', '#b6f09c', '#f4b0ff'];

interface Actor {
  kind: 'player' | 'villager' | 'hen';
  x: number;
  y: number;
  row: number;
  moving: boolean;
  path: Point[];
  look: number;
  home: Point;
  wait: number;
  villager?: Villager;
}

interface Spark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  color: string;
}

const middle = ([tx, ty]: Point): Point => [tx * T + T / 2, ty * T + T - 3];
const tileOf = (x: number, y: number): Point => [Math.floor(x / T), Math.floor((y - 1) / T)];
const isWall = (tx: number, ty: number) => tx < 0 || ty < 0 || tx >= COLS || ty >= ROWS || WALLS[ty][tx] === '#';

function collides(x: number, y: number) {
  return isWall(...tileOf(x - 5, y)) || isWall(...tileOf(x + 5, y)) || isWall(...tileOf(x - 5, y - 5)) || isWall(...tileOf(x + 5, y - 5));
}

/** Shortest walk from one tile to another, or to the closest tile that can be reached. */
function findPath(from: Point, to: Point): Point[] {
  const key = (x: number, y: number) => y * COLS + x;
  const parent = new Int32Array(COLS * ROWS).fill(-2);
  const queue = [key(...from)];
  parent[queue[0]] = -1;
  let best = queue[0];
  let bestDistance = Infinity;
  for (let i = 0; i < queue.length; i++) {
    const x = queue[i] % COLS;
    const y = (queue[i] / COLS) | 0;
    const distance = Math.hypot(x - to[0], y - to[1]);
    if (distance < bestDistance) {
      bestDistance = distance;
      best = queue[i];
      if (!distance) break;
    }
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
      const nx = x + dx;
      const ny = y + dy;
      if (isWall(nx, ny) || (dx && dy && (isWall(nx, y) || isWall(x, ny)))) continue;
      if (parent[key(nx, ny)] !== -2) continue;
      parent[key(nx, ny)] = queue[i];
      queue.push(key(nx, ny));
    }
  }
  const path: Point[] = [];
  for (let k = best; parent[k] !== -1; k = parent[k]) path.unshift(middle([k % COLS, (k / COLS) | 0]));
  return path;
}

const load = (name: string) =>
  new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = asset(`img/village/${name}.png`);
  });

function surface(width: number, height: number) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  return canvas.getContext('2d', { willReadFrequently: true })!;
}

export class VillageEngine {
  night = false;
  /** Set while a dialogue is open. */
  paused = false;
  onNear: (target: Target | null) => void = () => {};
  onInteract: (target: Target) => void = () => {};
  onMove: () => void = () => {};

  private playing = false;
  private hurrying = false;
  private readonly still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  private readonly ctx: CanvasRenderingContext2D;
  private readonly player: Actor;
  private readonly actors: Actor[];
  private readonly scratch = surface(64, 64);
  private readonly keys = new Set<string>();
  private art: { people: HTMLImageElement; hens: HTMLImageElement; water: HTMLCanvasElement; depth: Uint8ClampedArray } | null = null;
  private near: Target | null = null;
  private arrival: (() => void) | null = null;
  private sparks: Spark[] = [];
  private showUntil = 0;
  private nextBurst = 0;
  private frame = 0;
  private previous = 0;
  private dead = false;

  constructor(private readonly world: HTMLElement, canvas: HTMLCanvasElement, private readonly viewport: HTMLElement) {
    this.ctx = canvas.getContext('2d')!;
    const actor = (kind: Actor['kind'], home: Point, look: number, villager?: Villager): Actor => {
      const [x, y] = middle(home);
      return { kind, x, y, row: FACING.down, moving: false, path: [], look, home, wait: Math.random() * 4, villager };
    };
    this.player = actor('player', START, 0);
    this.actors = [this.player, ...villagers.map((v) => actor('villager', v.home, v.look, v)), ...hens.map((h) => actor('hen', h, 0))];
    this.start();
  }

  private async start() {
    const [people, henArt, water, depth] = await Promise.all(['people', 'hens', 'water', 'depth'].map(load));
    if (this.dead) return;
    const d = surface(W, H);
    d.drawImage(depth, 0, 0);
    const levels = d.getImageData(0, 0, W, H).data;
    // Ripples only show on open water, not across the things standing in front of it.
    const w = surface(water.width, water.height);
    w.drawImage(water, 0, 0);
    const ripples = w.getImageData(0, 0, water.width, water.height);
    for (let y = 0; y < water.height; y++) {
      for (let x = 0; x < water.width; x++) {
        if (levels[(y * W + WATER.x + (x % WATER.width)) * 4]) ripples.data[(y * water.width + x) * 4 + 3] = 0;
      }
    }
    w.putImageData(ripples, 0, 0);
    this.art = { people, hens: henArt, water: w.canvas, depth: levels };
    this.resume();
  }

  resume() {
    cancelAnimationFrame(this.frame);
    if (this.dead || !this.art) return;
    this.previous = performance.now();
    this.frame = requestAnimationFrame(this.tick);
  }

  pause() {
    cancelAnimationFrame(this.frame);
  }

  destroy() {
    this.dead = true;
    this.pause();
  }

  setPlaying(playing: boolean) {
    this.playing = playing;
    this.keys.clear();
    this.stop();
    this.sparks = [];
    this.showUntil = 0;
    if (!playing) {
      this.world.style.cssText = '';
      this.setNear(null);
    }
    this.resume();
  }

  press(code: string) {
    this.keys.add(code);
  }

  release(code: string) {
    this.keys.delete(code);
  }

  releaseAll() {
    this.keys.clear();
  }

  interact() {
    if (this.near) {
      this.stop();
      this.onInteract(this.near);
    }
  }

  /** Jogs to a place, then calls done. */
  visit(place: Place, done?: () => void) {
    this.walk(place.door, done);
    this.hurrying = true;
  }

  /** A tap on the map: talk to whoever is there, or walk to that spot. */
  tap(x: number, y: number) {
    const hit = this.actors.find((a) => a.kind === 'villager' && Math.abs(a.x - x) < 12 && y > a.y - 32 && y < a.y + 6);
    if (!hit) {
      this.walk(tileOf(x, y));
      return;
    }
    hit.path = [];
    hit.wait = 8;
    this.walk(tileOf(hit.x, hit.y), () => {
      this.updateNear();
      this.interact();
    });
  }

  fireworks() {
    if (!this.still) this.showUntil = performance.now() + 30000;
  }

  private stop() {
    this.player.path = [];
    this.player.moving = false;
    this.arrival = null;
  }

  private walk(to: Point, done?: () => void) {
    this.arrival = done ?? null;
    this.hurrying = false;
    if (this.still && !this.playing) {
      [this.player.x, this.player.y] = middle(to);
      this.finish();
      return;
    }
    this.player.path = findPath(tileOf(this.player.x, this.player.y), to);
    if (!this.player.path.length) this.finish();
  }

  private finish() {
    const done = this.arrival;
    this.arrival = null;
    done?.();
  }

  private readonly tick = (now: number) => {
    const dt = Math.min(now - this.previous, 50) / 1000;
    this.previous = now;
    if (!this.paused) this.movePlayer(dt);
    for (const a of this.actors) {
      if (a.kind === 'villager') this.moveVillager(a, dt);
      else if (a.kind === 'hen') this.moveHen(a, dt);
    }
    if (this.playing) {
      if (!this.paused) this.updateNear();
      this.follow();
    }
    this.draw(now, dt);
    this.frame = requestAnimationFrame(this.tick);
  };

  private movePlayer(dt: number) {
    const p = this.player;
    const held = (...codes: string[]) => (codes.some((c) => this.keys.has(c)) ? 1 : 0);
    const dx = held('ArrowRight', 'KeyD') - held('ArrowLeft', 'KeyA');
    const dy = held('ArrowDown', 'KeyS') - held('ArrowUp', 'KeyW');
    if (this.playing && (dx || dy)) {
      this.stop();
      const step = (SPEED.play * dt) / Math.hypot(dx, dy);
      if (!collides(p.x + dx * step, p.y)) p.x += dx * step;
      if (!collides(p.x, p.y + dy * step)) p.y += dy * step;
      p.row = dx ? (dx < 0 ? FACING.left : FACING.right) : dy < 0 ? FACING.up : FACING.down;
      p.moving = true;
      this.onMove();
      return;
    }
    if (p.path.length) {
      this.followPath(p, (!this.playing ? SPEED.overview : this.hurrying ? SPEED.hurry : SPEED.play) * dt);
      if (this.playing) this.onMove();
      if (!p.path.length) {
        p.moving = false;
        this.finish();
      }
      return;
    }
    p.moving = false;
  }

  private followPath(a: Actor, distance: number) {
    while (a.path.length && distance > 0) {
      const [tx, ty] = a.path[0];
      const dx = tx - a.x;
      const dy = ty - a.y;
      const length = Math.hypot(dx, dy);
      if (length > 0.5) a.row = Math.abs(dx) >= Math.abs(dy) ? (dx < 0 ? FACING.left : FACING.right) : dy < 0 ? FACING.up : FACING.down;
      if (length <= distance) {
        a.x = tx;
        a.y = ty;
        a.path.shift();
      } else {
        a.x += (dx / length) * distance;
        a.y += (dy / length) * distance;
      }
      distance -= length;
    }
    a.moving = a.path.length > 0;
  }

  private moveVillager(a: Actor, dt: number) {
    const dx = this.player.x - a.x;
    const dy = this.player.y - a.y;
    if (this.playing && Math.hypot(dx, dy) < REACH) {
      a.path = [];
      a.moving = false;
      a.wait = 1.5;
      a.row = Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? FACING.left : FACING.right) : dy < 0 ? FACING.up : FACING.down;
      return;
    }
    if (this.still) return;
    if (a.path.length) {
      this.followPath(a, SPEED.villager * dt);
      return;
    }
    a.wait -= dt;
    if (a.wait > 0) return;
    a.wait = 2 + Math.random() * 5;
    const spot = (n: number) => n + Math.round((Math.random() - 0.5) * 6);
    a.path = findPath(tileOf(a.x, a.y), [spot(a.home[0]), spot(a.home[1])]).slice(0, 7);
  }

  private moveHen(a: Actor, dt: number) {
    const dx = a.x - this.player.x;
    const dy = a.y - this.player.y;
    const distance = Math.hypot(dx, dy) || 1;
    a.moving = false;
    if (this.playing && distance < 44) {
      const step = SPEED.hen * dt;
      if (!collides(a.x + (dx / distance) * step, a.y)) a.x += (dx / distance) * step;
      if (!collides(a.x, a.y + (dy / distance) * step)) a.y += (dy / distance) * step;
      a.row = dx < 0 ? 0 : 1;
      a.moving = true;
      a.path = [];
      return;
    }
    if (this.still) return;
    if (a.path.length) {
      this.followPath(a, 22 * dt);
      a.row = a.path.length && a.path[0][0] < a.x ? 0 : 1;
      return;
    }
    a.wait -= dt;
    if (a.wait > 0) return;
    a.wait = 1 + Math.random() * 4;
    const [tx, ty] = tileOf(a.x, a.y);
    a.path = findPath([tx, ty], [tx + Math.round(Math.random() * 4 - 2), ty + Math.round(Math.random() * 2 - 1)]).slice(0, 3);
  }

  private updateNear() {
    const { x, y } = this.player;
    let best: Target | null = null;
    let closest = REACH;
    for (const place of places) {
      const [px, py] = middle(place.door);
      const distance = Math.hypot(px - x, py - y);
      if (distance < closest) {
        closest = distance;
        best = { kind: 'place', place };
      }
    }
    for (const a of this.actors) {
      if (!a.villager) continue;
      const distance = Math.hypot(a.x - x, a.y - y);
      if (distance < closest) {
        closest = distance;
        best = { kind: 'villager', villager: a.villager };
      }
    }
    this.setNear(best);
  }

  private setNear(target: Target | null) {
    const id = (t: Target | null) => t && (t.kind === 'place' ? t.place.id : t.villager.name);
    if (id(target) === id(this.near)) return;
    this.near = target;
    this.onNear(target);
  }

  /** Keeps the character in the middle of the screen, without showing past the edge of the map. */
  private follow() {
    const { clientWidth: vw, clientHeight: vh } = this.viewport;
    const scale = Math.max(Math.min(5, Math.max(2, Math.round(Math.min(vw / 420, vh / 260)))), vw / W, vh / H);
    const offset = (size: number, view: number, at: number) => Math.round(Math.min(0, Math.max(view - size * scale, view / 2 - at * scale)));
    const x = offset(W, vw, this.player.x);
    const y = offset(H, vh, this.player.y - 12);
    this.world.style.cssText = `width:${W * scale}px;transform:translate3d(${x}px,${y}px,0)`;
  }

  private draw(now: number, dt: number) {
    const { ctx, art } = this;
    if (!art) return;
    ctx.clearRect(0, 0, W, H);
    ctx.imageSmoothingEnabled = false;

    const ripple = this.still ? 0 : Math.floor(now / 280) % WATER.frames;
    ctx.globalAlpha = this.night ? 0.35 : 1;
    ctx.drawImage(art.water, ripple * WATER.width, 0, WATER.width, H, WATER.x, 0, WATER.width, H);
    ctx.globalAlpha = 1;

    const size = this.playing ? 1 : 2;
    const sorted = [...this.actors].sort((a, b) => a.y - b.y);
    for (const a of sorted) this.drawActor(a, now, size);

    if (!this.still) {
      for (const [cx, cy] of CHIMNEYS) {
        for (let k = 0; k < 5; k++) {
          const p = (now * 0.0003 + k / 5) % 1;
          const r = 1.5 + p * 3.5;
          ctx.fillStyle = `rgba(${this.night ? '120,125,160' : '235,232,240'},${(1 - p) * 0.55})`;
          ctx.beginPath();
          ctx.arc(cx + Math.sin(p * 5 + k) * 2 + p * 8, cy - p * 30, r, 0, 7);
          ctx.fill();
        }
      }
    }
    this.drawFireworks(now, dt);
  }

  private drawActor(a: Actor, now: number, size: number) {
    const art = this.art!;
    const hen = a.kind === 'hen';
    const [fw, fh] = hen ? [24, 24] : [16, 32];
    const step = Math.floor(now / (a.kind === 'player' ? 110 : 150));
    const column = !a.moving ? 0 : hen ? 1 + (step % 2) : step % 4;
    const w = fw * size;
    const h = fh * size;
    const left = Math.round(a.x - w / 2);
    const top = Math.round(a.y - h + (hen ? 3 : 2) * size);

    this.ctx.fillStyle = 'rgba(20,10,30,0.25)';
    this.ctx.beginPath();
    this.ctx.ellipse(a.x, a.y - size, 5 * size, 2 * size, 0, 0, 7);
    this.ctx.fill();

    const s = this.scratch;
    s.globalCompositeOperation = 'source-over';
    s.clearRect(0, 0, 64, 64);
    s.imageSmoothingEnabled = false;
    s.drawImage(hen ? art.hens : art.people, (hen ? 0 : a.look * 64) + column * fw, a.row * fh, fw, fh, 0, 0, w, h);
    if (this.night) {
      const [tx, ty] = tileOf(a.x, a.y);
      const light = Number(NIGHT_LIGHT[Math.min(ROWS - 1, Math.max(0, ty))][Math.min(COLS - 1, Math.max(0, tx))]) / 9;
      s.globalCompositeOperation = 'source-atop';
      s.fillStyle = `rgba(14,18,54,${(1 - light) * (a.kind === 'player' ? 0.45 : 0.7)})`;
      s.fillRect(0, 0, w, h);
    }
    // Hide the parts that are behind a building or a tree. Visitors can still make out their own character.
    const pixels = s.getImageData(0, 0, w, h);
    const base = a.y / 4;
    let covered = false;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const mx = left + x;
        const my = top + y;
        if (mx < 0 || my < 0 || mx >= W || my >= H || art.depth[(my * W + mx) * 4] <= base) continue;
        pixels.data[(y * w + x) * 4 + 3] *= a.kind === 'player' ? 0.45 : 0;
        covered = true;
      }
    }
    if (covered) s.putImageData(pixels, 0, 0);
    this.ctx.drawImage(s.canvas, 0, 0, w, h, left, top, w, h);
  }

  private drawFireworks(now: number, dt: number) {
    if (now < this.showUntil && now > this.nextBurst) {
      this.nextBurst = now + 350 + Math.random() * 500;
      const x = this.player.x + (Math.random() - 0.5) * 300;
      const y = this.player.y - 60 - Math.random() * 90;
      const color = SPARKS[Math.floor(Math.random() * SPARKS.length)];
      for (let i = 0; i < 44; i++) {
        const angle = (i / 44) * Math.PI * 2;
        const speed = 30 + (i % 3) * 20;
        this.sparks.push({ x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, life: 1.3, color });
      }
    }
    for (const s of this.sparks) {
      s.life -= dt;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.vx *= 0.985;
      s.vy = s.vy * 0.985 + 28 * dt;
      this.ctx.globalAlpha = Math.max(0, Math.min(1, s.life));
      this.ctx.fillStyle = s.color;
      this.ctx.fillRect(Math.round(s.x), Math.round(s.y), 2, 2);
    }
    this.ctx.globalAlpha = 1;
    this.sparks = this.sparks.filter((s) => s.life > 0);
  }
}
