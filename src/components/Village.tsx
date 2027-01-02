import { useCallback, useEffect, useRef, useState, type CSSProperties, type MouseEvent } from 'react';
import { Check, DoorOpen, Moon, Sun, X } from 'lucide-react';
import { Link } from 'react-router-dom';
import { asset } from '../asset';
import { toggleTheme, useTheme } from '../theme';
import { VillageEngine, type Target } from '../village/engine';
import { MAP, places, type Place, type Point } from '../village/places';
import { Face } from './Face';
import { Room } from './Rooms';

type Talk =
  | { kind: 'hello' }
  | { kind: 'villager'; name: string; look: number; text: string }
  | { kind: 'finale' };

const MOVE_KEYS = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'KeyW', 'KeyA', 'KeyS', 'KeyD'];
const at = ([x, y]: Point): CSSProperties => ({ left: `${(x / MAP.width) * 100}%`, top: `${(y / MAP.height) * 100}%` });

/** Outdoor places have no interior, so the view moves in close on the map instead. */
function backdrop(place: Place): CSSProperties {
  if (place.room) return { '--day': `url("${asset(`img/village/rooms/${place.room}.webp`)}")`, '--night': `url("${asset(`img/village/rooms/${place.room}.webp`)}")` } as CSSProperties;
  const [x, y] = [place.door[0] * MAP.tile, place.door[1] * MAP.tile];
  return {
    '--day': `url("${asset('img/village/day.webp')}")`,
    '--night': `url("${asset('img/village/night.webp')}")`,
    backgroundSize: `${MAP.width * 4}px`,
    backgroundPosition: `clamp(100vw - ${MAP.width * 4}px, 50vw - ${x * 4}px, 0px) clamp(100vh - ${MAP.height * 4}px, 14vh - ${y * 4 - 60}px, 0px)`,
  } as CSSProperties;
}

const canHover = () => matchMedia('(hover: hover)').matches;

interface Props {
  playing: boolean;
  setPlaying: (playing: boolean) => void;
}

export function Village({ playing, setPlaying }: Props) {
  const dark = useTheme() === 'dark';
  const viewport = useRef<HTMLDivElement>(null);
  const world = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const engine = useRef<VillageEngine | null>(null);
  const primary = useRef<HTMLButtonElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const headedFor = useRef<Place | null>(null);
  const linesHeard = useRef<Record<string, number>>({});
  const [near, setNear] = useState<Target | null>(null);
  const [talk, setTalk] = useState<Talk | null>(null);
  const [inside, setInside] = useState<Place | null>(null);
  const [found, setFound] = useState<string[]>([]);
  const [party, setParty] = useState(false);
  const [moved, setMoved] = useState(false);
  const night = dark || party;

  const open = useCallback((target: Target) => {
    if (target.kind === 'place') {
      const { place } = target;
      setFound((f) => (f.includes(place.id) ? f : [...f, place.id]));
      setInside(place);
      return;
    }
    const { name, look, lines } = target.villager;
    const heard = linesHeard.current[name] ?? 0;
    linesHeard.current[name] = heard + 1;
    setTalk({ kind: 'villager', name, look, text: lines[heard % lines.length] });
  }, []);

  useEffect(() => {
    const e = new VillageEngine(world.current!, canvas.current!, viewport.current!);
    engine.current = e;
    e.onNear = setNear;
    e.onInteract = open;
    e.onMove = () => setMoved(true);
    const v = viewport.current!;
    v.scrollLeft = (v.scrollWidth - v.clientWidth) / 2;
    const seen = new IntersectionObserver(([entry]) => (entry.isIntersecting ? e.resume() : e.pause()));
    seen.observe(v);
    return () => {
      seen.disconnect();
      e.destroy();
    };
  }, [open]);

  useEffect(() => {
    engine.current!.night = night;
  }, [night]);

  useEffect(() => {
    const busy = talk !== null || inside !== null;
    engine.current!.paused = busy;
    engine.current!.releaseAll();
    world.current!.inert = busy;
    if (inside) heading.current?.focus();
    else if (talk) primary.current?.focus();
    else if (playing) viewport.current?.focus();
  }, [talk, inside, playing]);

  // While someone is playing, the rest of the page is out of reach.
  useEffect(() => {
    if (!playing) return;
    const e = engine.current!;
    const v = viewport.current!;
    const rest = document.querySelectorAll<HTMLElement>('.skip, .header, .footer, main > :not(.hero), .hero-text');
    rest.forEach((el) => (el.inert = true));
    document.documentElement.classList.add('in-village');
    v.scrollTo(0, 0);
    e.setPlaying(true);
    const place = headedFor.current;
    headedFor.current = null;
    if (place) e.visit(place, () => open({ kind: 'place', place }));
    else setTalk({ kind: 'hello' });
    return () => {
      rest.forEach((el) => (el.inert = false));
      document.documentElement.classList.remove('in-village');
      e.setPlaying(false);
      setTalk(null);
      setInside(null);
      setParty(false);
      v.scrollLeft = (v.scrollWidth - v.clientWidth) / 2;
    };
  }, [playing, open]);

  const close = useCallback(() => setTalk(null), []);

  const goOutside = useCallback(() => {
    setInside(null);
    if (found.length === places.length && !party) {
      setParty(true);
      engine.current!.fireworks();
      setTalk({ kind: 'finale' });
    }
  }, [found, party]);

  useEffect(() => {
    if (!playing) return;
    const e = engine.current!;
    const down = (event: KeyboardEvent) => {
      if (event.ctrlKey || event.metaKey || event.altKey || document.querySelector('dialog[open]')) return;
      if (event.code === 'Escape') {
        if (inside) goOutside();
        else if (talk) close();
        else setPlaying(false);
      } else if (inside) {
        return;
      } else if (talk) {
        if (event.code === 'KeyE' && !event.repeat) close();
      } else if (MOVE_KEYS.includes(event.code)) {
        event.preventDefault();
        e.press(event.code);
      } else if (event.code === 'KeyE' && !event.repeat) {
        e.interact();
      }
    };
    const up = (event: KeyboardEvent) => e.release(event.code);
    const blur = () => e.releaseAll();
    addEventListener('keydown', down);
    addEventListener('keyup', up);
    addEventListener('blur', blur);
    return () => {
      removeEventListener('keydown', down);
      removeEventListener('keyup', up);
      removeEventListener('blur', blur);
    };
  }, [playing, talk, inside, close, goOutside, setPlaying]);

  const followSign = (event: MouseEvent, place: Place) => {
    if (event.metaKey || event.ctrlKey || event.shiftKey) return;
    event.preventDefault();
    if (playing) {
      engine.current!.visit(place, () => open({ kind: 'place', place }));
      return;
    }
    headedFor.current = place;
    setPlaying(true);
  };

  const tapGround = (event: MouseEvent) => {
    if ((event.target as HTMLElement).closest('a')) return;
    if (!playing) {
      setPlaying(true);
      return;
    }
    if (talk || inside) return;
    const box = world.current!.getBoundingClientRect();
    engine.current!.tap(((event.clientX - box.left) / box.width) * MAP.width, ((event.clientY - box.top) / box.height) * MAP.height);
  };

  return (
    <div className={playing ? 'village playing' : 'village'} ref={viewport} tabIndex={-1} role={playing ? 'application' : undefined} aria-label={playing ? 'Village. Use the arrow keys to walk and E to look inside.' : undefined}>
      <nav className={night ? 'world is-night' : 'world'} ref={world} aria-label="Village map" onClick={tapGround}>
        <img className="day" src={asset('img/village/day.webp')} alt="" width={MAP.width} height={MAP.height} draggable={false} />
        <img className="night" src={asset('img/village/night.webp')} alt="" width={MAP.width} height={MAP.height} draggable={false} />
        <canvas ref={canvas} width={MAP.width} height={MAP.height} />
        {places.map((p) => (
          <Link
            key={p.id}
            className="sign"
            style={at(p.sign)}
            to={`/#${p.id}`}
            draggable={false}
            onPointerEnter={(e) => !playing && e.pointerType === 'mouse' && engine.current!.visit(p)}
            onFocus={(e) => !playing && e.currentTarget.matches(':focus-visible') && engine.current!.visit(p)}
            onClick={(e) => followSign(e, p)}
          >
            {p.label}
            {found.includes(p.id) && <Check className="found" size={16} aria-label="Found" />}
          </Link>
        ))}
      </nav>

      {playing && !inside && (
        <div className="hud">
          <p className="score" role="status">{found.length} of {places.length} places found</p>
          <div className="hud-buttons">
            <button className="wood" onClick={toggleTheme}>{dark ? <Sun size={18} /> : <Moon size={18} />}{dark ? 'Day' : 'Night'}</button>
            <button className="wood" onClick={() => setPlaying(false)}><X size={18} />Leave</button>
          </div>
        </div>
      )}

      {playing && !talk && !inside && (near || !moved) && (
        <div className="prompt">
          {near ? (
            <button className="wood" onClick={() => engine.current!.interact()}>
              {near.kind === 'place' ? `Look inside ${near.place.label}` : `Talk to ${near.villager.name}`}
              {canHover() && <kbd>E</kbd>}
            </button>
          ) : (
            <p>{canHover() ? 'Walk with the arrow keys or WASD, or click where you want to go.' : 'Tap where you want to go.'}</p>
          )}
        </div>
      )}

      {playing && inside && (
        <div className={inside.room ? 'inside indoors' : 'inside'} role="dialog" aria-modal="true" aria-labelledby="inside-name" style={backdrop(inside)}>
          <div className="board inside-board">
            <header className="inside-head">
              <h2 id="inside-name" ref={heading} tabIndex={-1}>{inside.title}</h2>
              <button className="wood" onClick={goOutside}><DoorOpen size={18} />Go outside</button>
            </header>
            <div className="inside-work"><Room id={inside.id} inGame /></div>
          </div>
        </div>
      )}

      {playing && talk && (
        <div className="talk" role="dialog" aria-labelledby="talk-name" aria-describedby="talk-text">
          <Face look={talk.kind === 'villager' ? talk.look : 0} />
          <div>
            <h2 id="talk-name">{talk.kind === 'villager' ? talk.name : 'Rafhael'}</h2>
            <p id="talk-text">
              {talk.kind === 'hello' && 'Hi, I’m Rafhael. Welcome to my village! There are nine places to look inside. Visit them all and something happens.'}
              {talk.kind === 'villager' && talk.text}
              {talk.kind === 'finale' && 'You found all nine. Thanks for walking around! If you need pictures, videos or a website, send me a message.'}
            </p>
            <p className="talk-actions">
              {talk.kind === 'hello' && <button className="wood" ref={primary} onClick={close}>Start walking</button>}
              {talk.kind === 'villager' && <button className="wood" ref={primary} onClick={close}>Goodbye</button>}
              {talk.kind === 'finale' && (
                <>
                  <button className="wood" ref={primary} onClick={() => { setTalk(null); setInside(places.find((p) => p.id === 'contact')!); }}>Send a message</button>
                  <button className="wood pale" onClick={close}>Watch the fireworks</button>
                </>
              )}
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
